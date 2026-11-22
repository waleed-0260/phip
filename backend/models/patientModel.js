const pool = require('../config/db');
const { escapeLike } = require('../utils/validators');

const PATIENT_COLUMNS = `
  id, phip_id, national_id_type, full_name, father_or_guardian, date_of_birth,
  gender, blood_group, phone, city, created_by_hospital_id, created_at, updated_at
`;

const LINK_COLUMNS = `
  id, hospital_id, patient_id, local_mrn, relation_type, status, first_visit_at, last_visit_at
`;

const PATIENT_UPDATABLE_FIELDS = {
  full_name: 'full_name',
  father_or_guardian: 'father_or_guardian',
  date_of_birth: 'date_of_birth',
  gender: 'gender',
  blood_group: 'blood_group',
  phone: 'phone',
  city: 'city',
};

const LINK_UPDATABLE_FIELDS = {
  local_mrn: 'local_mrn',
  status: 'status',
  last_visit_at: 'last_visit_at',
};

function mapLinkedRow(row) {
  if (!row) {
    return null;
  }

  return {
    patient: {
      id: row.id,
      phip_id: row.phip_id,
      national_id_type: row.national_id_type,
      full_name: row.full_name,
      father_or_guardian: row.father_or_guardian,
      date_of_birth: row.date_of_birth,
      gender: row.gender,
      blood_group: row.blood_group,
      phone: row.phone,
      city: row.city,
      created_by_hospital_id: row.created_by_hospital_id,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
    link: {
      id: row.link_id,
      hospital_id: row.hospital_id,
      patient_id: row.patient_id,
      local_mrn: row.local_mrn,
      relation_type: row.relation_type,
      status: row.link_status,
      first_visit_at: row.first_visit_at,
      last_visit_at: row.last_visit_at,
    },
  };
}

async function getLinkedPatient(hospitalId, patientId) {
  const { rows } = await pool.query(
    `SELECT
       p.id, p.phip_id, p.national_id_type, p.full_name, p.father_or_guardian,
       p.date_of_birth, p.gender, p.blood_group, p.phone, p.city,
       p.created_by_hospital_id, p.created_at, p.updated_at,
       hp.id AS link_id, hp.hospital_id, hp.patient_id, hp.local_mrn,
       hp.relation_type, hp.status AS link_status, hp.first_visit_at, hp.last_visit_at
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     WHERE hp.hospital_id = $1 AND hp.patient_id = $2 AND hp.status <> 'revoked'`,
    [hospitalId, patientId]
  );

  return mapLinkedRow(rows[0]);
}

async function registerOrLink(client, data) {
  const {
    hospitalId,
    nationalIdType,
    nationalIdHash,
    fullName,
    fatherOrGuardian,
    dateOfBirth,
    gender,
    bloodGroup,
    phone,
    city,
    localMrn,
  } = data;

  const insertPatient = await client.query(
    `INSERT INTO patients
       (national_id_type, national_id_hash, full_name, father_or_guardian,
        date_of_birth, gender, blood_group, phone, city, created_by_hospital_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (national_id_type, national_id_hash) DO NOTHING
     RETURNING ${PATIENT_COLUMNS}`,
    [
      nationalIdType,
      nationalIdHash,
      fullName,
      fatherOrGuardian,
      dateOfBirth,
      gender,
      bloodGroup,
      phone,
      city,
      hospitalId,
    ]
  );

  let patient = insertPatient.rows[0] || null;
  const alreadyExisted = !patient;

  if (!patient) {
    const existing = await client.query(
      `SELECT ${PATIENT_COLUMNS}
       FROM patients
       WHERE national_id_type = $1 AND national_id_hash = $2`,
      [nationalIdType, nationalIdHash]
    );
    patient = existing.rows[0];
  }

  const relationType = patient.created_by_hospital_id === hospitalId ? 'registered' : 'treating';

  const insertLink = await client.query(
    `INSERT INTO hospital_patients (hospital_id, patient_id, local_mrn, relation_type)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (hospital_id, patient_id) DO NOTHING
     RETURNING ${LINK_COLUMNS}`,
    [hospitalId, patient.id, localMrn, relationType]
  );

  let link = insertLink.rows[0] || null;
  if (!link) {
    const existingLink = await client.query(
      `SELECT ${LINK_COLUMNS}
       FROM hospital_patients
       WHERE hospital_id = $1 AND patient_id = $2`,
      [hospitalId, patient.id]
    );
    link = existingLink.rows[0];
  }

  return { patient, link, alreadyExisted };
}

function buildListConditions(hospitalId, { search, status }) {
  const conditions = ["hp.hospital_id = $1", "hp.status <> 'revoked'"];
  const values = [hospitalId];

  if (status) {
    values.push(status);
    conditions.push(`hp.status = $${values.length}`);
  }

  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(p.full_name ILIKE ${placeholder} OR p.phip_id ILIKE ${placeholder} OR hp.local_mrn ILIKE ${placeholder})`
    );
  }

  return { conditions, values };
}

async function listLinkedPatients(
  hospitalId,
  { search, status, limit = 50, offset = 0, orderBy = 'visits' } = {}
) {
  const { conditions, values } = buildListConditions(hospitalId, { search, status });

  values.push(limit, offset);

  const order =
    orderBy === 'created'
      ? 'p.created_at DESC, p.id DESC'
      : 'hp.last_visit_at DESC NULLS LAST, hp.first_visit_at DESC';

  const { rows } = await pool.query(
    `SELECT
       p.id, p.phip_id, p.full_name, p.date_of_birth, p.gender, p.created_at,
       hp.local_mrn, hp.relation_type, hp.status, hp.first_visit_at, hp.last_visit_at
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ${order}
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return rows;
}

async function countLinkedPatients(hospitalId, { search, status } = {}) {
  const { conditions, values } = buildListConditions(hospitalId, { search, status });

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows[0].total;
}

async function getPatientCounts(hospitalId, patientId) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int
        FROM hospital_records
        WHERE hospital_id = $1 AND patient_id = $2 AND deleted_at IS NULL) AS records,
       (SELECT COUNT(*)::int
        FROM prescriptions
        WHERE hospital_id = $1 AND patient_id = $2 AND deleted_at IS NULL) AS prescriptions`,
    [hospitalId, patientId]
  );

  return rows[0];
}

async function updatePatient(patientId, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(PATIENT_UPDATABLE_FIELDS)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return null;
  }

  values.push(patientId);

  const { rows } = await pool.query(
    `UPDATE patients
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING ${PATIENT_COLUMNS}`,
    values
  );

  return rows[0] || null;
}

async function updateLink(hospitalId, patientId, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(LINK_UPDATABLE_FIELDS)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return null;
  }

  values.push(hospitalId, patientId);

  const { rows } = await pool.query(
    `UPDATE hospital_patients
     SET ${assignments.join(', ')}
     WHERE hospital_id = $${values.length - 1} AND patient_id = $${values.length}
     RETURNING ${LINK_COLUMNS}`,
    values
  );

  return rows[0] || null;
}

module.exports = {
  getLinkedPatient,
  registerOrLink,
  listLinkedPatients,
  countLinkedPatients,
  getPatientCounts,
  updatePatient,
  updateLink,
};
