const pool = require('../config/db');
const shareRequestModel = require('./shareRequestModel');

const PUBLIC_COLUMNS = `
  id, hospital_id, patient_id, patient_name, patient_identifier, record_type,
  description, status, details, version, created_at, updated_at
`;

const UPDATABLE_FIELDS = {
  patientName: 'patient_name',
  patientIdentifier: 'patient_identifier',
  recordType: 'record_type',
  description: 'description',
  status: 'status',
};

function sharePredicate(hospitalPlaceholder) {
  return shareRequestModel.hasActiveHospitalConnectionSql({
    currentHospital: hospitalPlaceholder,
    patient: 'hr.patient_id',
    ownerHospital: 'hr.hospital_id',
  });
}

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

async function listByHospital(hospitalId, { status, limit, offset } = {}) {
  const safeLimit = normalizeLimit(limit);
  const safeOffset = normalizeOffset(offset);

  const conditions = [
    'hr.deleted_at IS NULL',
    `(hr.hospital_id=$1 OR (${sharePredicate('$1')}))`,
  ];
  const values = [hospitalId];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  values.push(safeLimit, safeOffset);

  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM hospital_records hr
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return rows;
}

async function countByHospital(hospitalId, { status } = {}) {
  const conditions = ['hospital_id = $1'];
  const values = [hospitalId];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM hospital_records hr
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows[0].total;
}

async function getStats(hospitalId) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total_records,
       COUNT(*) FILTER (WHERE status = 'active')::int AS active_records,
       COUNT(*) FILTER (WHERE status = 'archived')::int AS archived_records
     FROM hospital_records
     WHERE hospital_id = $1 AND deleted_at IS NULL`,
    [hospitalId]
  );

  return rows[0];
}

async function findByIdForHospital(id, hospitalId) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM hospital_records hr
     WHERE hr.id=$1 AND hr.deleted_at IS NULL
       AND (hr.hospital_id=$2 OR (${sharePredicate('$2')}))`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

async function createRecord(data) {
  const { hospitalId, patientName, patientIdentifier, recordType, description, status } = data;

  const { rows } = await pool.query(
    `INSERT INTO hospital_records
       (hospital_id, patient_name, patient_identifier, record_type, description, status)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 'active'))
     RETURNING ${PUBLIC_COLUMNS}`,
    [hospitalId, patientName, patientIdentifier, recordType, description, status]
  );

  return rows[0];
}

async function updateRecord(id, hospitalId, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(UPDATABLE_FIELDS)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return findByIdForHospital(id, hospitalId);
  }

  values.push(id, hospitalId);

  const { rows } = await pool.query(
    `UPDATE hospital_records
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = ${values.length - 1} AND hospital_id = ${values.length}
       AND deleted_at IS NULL
     RETURNING ${PUBLIC_COLUMNS}`,
    values
  );

  return rows[0] || null;
}

async function deleteRecord(id, hospitalId) {
  const { rows } = await pool.query(
    `UPDATE hospital_records SET deleted_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND hospital_id = $2 AND deleted_at IS NULL
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

module.exports = {
  listByHospital,
  countByHospital,
  getStats,
  findByIdForHospital,
  createRecord,
  updateRecord,
  deleteRecord,
};
