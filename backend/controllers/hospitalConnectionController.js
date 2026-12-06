const pool = require('../config/db');
const auditModel = require('../models/auditModel');
const { parsePositiveInt, validateOptionalText } = require('../utils/validators');

const VALID_STATUSES = new Set(['pending', 'approved', 'rejected', 'revoked']);

function paging(req) {
  const limit = Number(req.query.limit);
  const offset = Number(req.query.offset);
  return {
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 50,
    offset: Number.isInteger(offset) && offset >= 0 ? offset : 0,
  };
}

function validateStatus(req, res) {
  const status = req.query.status;
  if (status !== undefined && !VALID_STATUSES.has(status)) {
    res.status(400).json({ message: 'Invalid hospital sharing status' });
    return false;
  }
  return true;
}

async function list(req, res, next, direction) {
  try {
    if (!validateStatus(req, res)) return;
    const { limit, offset } = paging(req);
    const filter = direction === 'incoming'
      ? 'hc.receiving_hospital_id = $1'
      : direction === 'outgoing'
        ? 'hc.requesting_hospital_id = $1'
        : '(hc.receiving_hospital_id = $1 OR hc.requesting_hospital_id = $1)';
    const state = req.query.status ? ' AND hc.status = $2' : '';
    const params = req.query.status ? [req.hospital.id, req.query.status] : [req.hospital.id];
    const { rows: counts } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM hospital_connections hc WHERE ${filter}${state}`,
      params
    );
    const { rows } = await pool.query(
      `SELECT hc.id, hc.requesting_hospital_id, hc.receiving_hospital_id,
              hc.status, hc.requested_at, hc.responded_at, hc.response_note,
              origin.name AS requesting_hospital_name,
              recipient.name AS receiving_hospital_name,
              CASE WHEN hc.requesting_hospital_id = $1
                   THEN recipient.name ELSE origin.name END AS other_hospital_name
       FROM hospital_connections hc
       JOIN hospitals origin ON origin.id = hc.requesting_hospital_id
       JOIN hospitals recipient ON recipient.id = hc.receiving_hospital_id
       WHERE ${filter}${state}
       ORDER BY CASE WHEN hc.status = 'pending' THEN 0 ELSE 1 END,
                hc.updated_at DESC, hc.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ requests: rows, total: counts[0].total, pagination: { total: counts[0].total, limit, offset } });
  } catch (err) { next(err); }
}

function listIncoming(req, res, next) { return list(req, res, next, 'incoming'); }
function listOutgoing(req, res, next) { return list(req, res, next, 'outgoing'); }
function listConnections(req, res, next) { return list(req, res, next, 'all'); }

async function countIncoming(req, res, next) {
  try {
    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS total FROM hospital_connections WHERE receiving_hospital_id=$1 AND status='pending'",
      [req.hospital.id]
    );
    res.json({ total: rows[0].total });
  } catch (err) { next(err); }
}

const TRANSITIONS = Object.freeze({
  approve: { from: 'pending', to: 'approved', role: 'receiver' },
  reject: { from: 'pending', to: 'rejected', role: 'receiver' },
  revoke: { from: 'approved', to: 'revoked', role: 'either' },
  request: { from: ['rejected', 'revoked'], to: 'pending', role: 'requester' },
});

async function transition(req, res, next) {
  const id = parsePositiveInt(req.params.id);
  const operation = req.params.action;
  const config = TRANSITIONS[operation];
  if (!id || !config) return res.status(400).json({ message: 'Invalid connection request or action' });
  let note;
  try {
    note = validateOptionalText(req.body?.note, { field: 'note', maxLength: 1000 });
  } catch (err) { return res.status(400).json({ message: err.message }); }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT * FROM hospital_connections WHERE id=$1 FOR UPDATE', [id]
    );
    const row = rows[0];
    if (!row || ![row.requesting_hospital_id, row.receiving_hospital_id].includes(req.hospital.id)) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Hospital sharing request not found' });
    }
    if ((config.role === 'receiver' && row.receiving_hospital_id !== req.hospital.id) ||
        (config.role === 'requester' && row.requesting_hospital_id !== req.hospital.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'This hospital cannot perform that action' });
    }
    if (!(Array.isArray(config.from) ? config.from.includes(row.status) : row.status === config.from)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Request state has changed; refresh and retry' });
    }
    const { rows: approvals } = await client.query(
      "SELECT COUNT(*)::int AS approved FROM hospitals WHERE id IN ($1,$2) AND status='approved'",
      [row.requesting_hospital_id, row.receiving_hospital_id]
    );
    if (Number(approvals[0].approved) !== 2) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Both hospitals must be approved' });
    }
    const updated = await client.query(
      `UPDATE hospital_connections
       SET status=$2::varchar, responded_by=$3, responded_at=NOW(), response_note=$4,
           ever_revoked=CASE WHEN $2::varchar='revoked' THEN TRUE ELSE ever_revoked END,
           requested_at=CASE WHEN $2::varchar='pending' THEN NOW() ELSE requested_at END,
           updated_at=NOW()
       WHERE id=$1 RETURNING *`,
      [id, config.to, req.staff?.id ?? null, note]
    );
    for (const hospitalId of [row.requesting_hospital_id, row.receiving_hospital_id]) {
      await client.query(
        `INSERT INTO hospital_audit_logs (hospital_id, action, entity_type, entity_id, details)
         VALUES ($1,$2,'hospital_connection',$3,$4::jsonb)`,
        [hospitalId, `hospital_connection.${operation}`, id,
          JSON.stringify({ actorHospitalId: req.hospital.id, actorStaffId: req.staff?.id ?? null,
            otherHospitalId: hospitalId === row.requesting_hospital_id ? row.receiving_hospital_id : row.requesting_hospital_id })]
      );
    }
    await client.query('COMMIT');
    return res.json({ message: `Hospital connection ${config.to}`, connection: updated.rows[0] });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally { client.release(); }
}

module.exports = { listIncoming, listOutgoing, listConnections, countIncoming, transition };
