const pool = require('../config/db');

const PUBLIC_COLUMNS = `
  id, hospital_id, action, entity_type, entity_id, details, created_at
`;

function normalizeLimit(value, fallback = 50, max = 100) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit <= 0) {
    return fallback;
  }
  return Math.min(limit, max);
}

function normalizeOffset(value) {
  const offset = Number(value);
  if (!Number.isInteger(offset) || offset < 0) {
    return 0;
  }
  return offset;
}

async function log({ hospitalId, action, entityType, entityId, details }) {
  const { rows } = await pool.query(
    `INSERT INTO hospital_audit_logs
       (hospital_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${PUBLIC_COLUMNS}`,
    [
      hospitalId,
      action,
      entityType || null,
      entityId || null,
      details ? JSON.stringify(details) : null,
    ]
  );

  return rows[0];
}

async function listByHospital(hospitalId, { limit, offset } = {}) {
  const safeLimit = normalizeLimit(limit);
  const safeOffset = normalizeOffset(offset);

  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM hospital_audit_logs
     WHERE hospital_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [hospitalId, safeLimit, safeOffset]
  );

  return rows;
}

async function countByHospital(hospitalId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM hospital_audit_logs
     WHERE hospital_id = $1`,
    [hospitalId]
  );

  return rows[0].total;
}

module.exports = { log, listByHospital, countByHospital };
