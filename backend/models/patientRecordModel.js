const pool = require('../config/db');
const shareRequestModel = require('./shareRequestModel');

const RECORD_COLUMNS = `
  id, hospital_id, patient_id, patient_name, patient_identifier, record_type,
  description, status, details, created_at, updated_at, deleted_at
`;

function sharedAccess({ hospital, patient, source }) {
  return shareRequestModel.hasActiveHospitalConnectionSql({
    currentHospital: hospital,
    patient,
    ownerHospital: source,
  });
}

function buildFilters(hospitalId, patientId, { recordType, status } = {}) {
  const conditions = [
    'patient_id = $2', 'deleted_at IS NULL',
    `(hospital_id = $1 OR (${sharedAccess({
      hospital: '$1', patient: '$2', source: 'hospital_id',
    })}))`,
  ];
  const values = [hospitalId, patientId];

  if (recordType) {
    values.push(recordType);
    conditions.push(`record_type = $${values.length}`);
  }

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  return { conditions, values };
}

async function listByPatient(hospitalId, patientId, { recordType, status, limit, offset } = {}) {
  const { conditions, values } = buildFilters(hospitalId, patientId, { recordType, status });

  values.push(limit, offset);

  const { rows } = await pool.query(
    `SELECT ${RECORD_COLUMNS}
     FROM hospital_records
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC, id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return rows;
}

async function countByPatient(hospitalId, patientId, { recordType, status } = {}) {
  const { conditions, values } = buildFilters(hospitalId, patientId, { recordType, status });

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM hospital_records
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows[0].total;
}

async function findByIdForPatient(hospitalId, patientId, recordId) {
  const { rows } = await pool.query(
    `SELECT ${RECORD_COLUMNS}
     FROM hospital_records
     WHERE id = $1 AND patient_id = $3 AND deleted_at IS NULL
       AND (hospital_id = $2 OR (${sharedAccess({
         hospital: '$2', patient: '$3', source: 'hospital_id',
       })}))`,
    [recordId, hospitalId, patientId]
  );

  return rows[0] || null;
}

async function createRecord(data, connection = pool) {
  const {
    hospitalId,
    patientId,
    patientName,
    patientIdentifier,
    recordType,
    description,
    status,
    details,
  } = data;

  const { rows } = await connection.query(
    `INSERT INTO hospital_records
       (hospital_id, patient_id, patient_name, patient_identifier, record_type,
        description, status, details)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${RECORD_COLUMNS}`,
    [
      hospitalId,
      patientId,
      patientName,
      patientIdentifier,
      recordType,
      description,
      status,
      JSON.stringify(details || {}),
    ]
  );

  return rows[0];
}

module.exports = {
  listByPatient,
  countByPatient,
  findByIdForPatient,
  createRecord,
};
