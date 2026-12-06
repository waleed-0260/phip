const pool = require('../config/db');
const shareRequestModel = require('../models/shareRequestModel');
const {
  ValidationError, isUuid, parsePositiveInt, cleanString,
  validateRecordStatus, validateDetails, validateOptionalText
} = require('../utils/validators');

// Cross-hospital edits are limited to existing clinical records belonging to
// the stated patient. The original hospital, patient and authorship never change.
function readParams(req, res) {
  const patientId = req.params.patientId;
  const recordId = parsePositiveInt(req.params.recordId);
  if (!isUuid(patientId) || !recordId) {
    res.status(400).json({ message: 'Invalid patient or record id' });
    return null;
  }
  return { patientId, recordId };
}

async function update(req, res, next) {
  const parsed = readParams(req, res);
  if (!parsed) return;
  const { patientId, recordId } = parsed;
  let updates;
  try {
    updates = {};
    if (req.body.record_type !== undefined) {
      const type = cleanString(req.body.record_type);
      if (!type || type.length > 120) {
        return res.status(400).json({ message: 'record_type must be 1-120 characters' });
      }
      updates.record_type = type;
    }
    if (req.body.description !== undefined) {
      updates.description = validateOptionalText(req.body.description,
        { field: 'description', maxLength: 10000 });
    }
    if (req.body.status !== undefined) {
      updates.status = validateRecordStatus(req.body.status);
    }
    if (req.body.details !== undefined) {
      updates.details = validateDetails(req.body.details);
    }
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: 'No valid fields provided' });
    }
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ message: err.message });
    return next(err);
  }

  const actorHospitalId = req.hospital.id;
  const actorStaffId = req.staff?.id ?? null;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT * FROM hospital_records
       WHERE id=$1 AND patient_id=$2 AND deleted_at IS NULL FOR UPDATE`,
      [recordId, patientId]
    );
    const original = found.rows[0];
    if (!original) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Record not found' });
    }

    // Lock the approved pair for the duration of the update. A concurrent
    // revoke cannot commit until the in-flight update commits.
    if (original.hospital_id !== actorHospitalId) {
      const permission = await client.query(
        `SELECT hc.id FROM hospital_connections hc
         JOIN hospitals source_h ON source_h.id=$2 AND source_h.status='approved'
         JOIN hospitals actor_h ON actor_h.id=$1 AND actor_h.status='approved'
         WHERE hc.status='approved'
           AND ((hc.requesting_hospital_id=$1 AND hc.receiving_hospital_id=$2)
             OR (hc.receiving_hospital_id=$1 AND hc.requesting_hospital_id=$2))
         FOR SHARE OF hc, source_h, actor_h`,
        [actorHospitalId, original.hospital_id]
      );
      if (permission.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Record not shared with this hospital' });
      }
    }

    await client.query("SELECT set_config('phip.actor_hospital_id',$1,true)",
      [String(actorHospitalId)]);
    await client.query("SELECT set_config('phip.actor_staff_id',$1,true)",
      [actorStaffId === null ? '' : String(actorStaffId)]);
    const assignments = [], values = [];
    for (const [field, value] of Object.entries(updates)) {
      values.push(field === 'details' ? JSON.stringify(value) : value);
      assignments.push(`${field}=$${values.length}`);
    }
    values.push(recordId);
    const result = await client.query(
      `UPDATE hospital_records
       SET ${assignments.join(', ')}, updated_at=NOW()
       WHERE id=$${values.length} AND deleted_at IS NULL
       RETURNING id, hospital_id, patient_id, record_type, description,
                 status, details, version, created_at, updated_at`,
      values
    );
    const detail = JSON.stringify({
      actorHospitalId, actorStaffId, ownerHospitalId: original.hospital_id,
      patientId, fields: Object.keys(updates),
      previousVersion: original.version,
    });
    for (const hospitalId of new Set([actorHospitalId, original.hospital_id])) {
      await client.query(
        `INSERT INTO hospital_audit_logs
            (hospital_id, action, entity_type, entity_id, details)
         VALUES ($1,'record.versioned_update','record',$2,$3::jsonb)`,
        [hospitalId, recordId, detail]
      );
    }
    await client.query('COMMIT');
    return res.json({ record: result.rows[0], message: 'Record updated with version history' });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally { client.release(); }
}

async function versions(req, res, next) {
  const parsed = readParams(req, res);
  if (!parsed) return;
  const { patientId, recordId } = parsed;
  try {
    const shared = shareRequestModel.hasActiveHospitalConnectionSql({
      currentHospital: '$2', patient: '$3', ownerHospital: 'hr.hospital_id',
    });
    const { rows: history } = await pool.query(
      `SELECT hv.previous_version, hv.previous_record,
              hv.modified_by_hospital_id, hv.modified_by_staff_id,
              hv.modified_at
       FROM hospital_record_versions hv
       JOIN hospital_records hr ON hr.id=hv.record_id
       WHERE hr.id=$1 AND hr.patient_id=$3 AND hr.deleted_at IS NULL
         AND (hr.hospital_id=$2 OR (${shared}))
       ORDER BY hv.id DESC LIMIT 100`,
      [recordId, req.hospital.id, patientId]
    );
    const { rows: accessible } = await pool.query(
      `SELECT 1 FROM hospital_records hr
       WHERE hr.id=$1 AND hr.patient_id=$3 AND hr.deleted_at IS NULL
         AND (hr.hospital_id=$2 OR (${shared}))`,
      [recordId, req.hospital.id, patientId]
    );
    if (!accessible.length) return res.status(404).json({ message: 'Record not found' });
    return res.json({ versions: history });
  } catch (err) { return next(err); }
}

module.exports = { update, versions };
