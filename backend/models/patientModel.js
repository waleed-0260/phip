const pool = require('../config/db');
const { nationalAccessSql } = require('./nationalConsentModel');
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

function normalizeName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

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
      is_shared: Boolean(row.is_shared),
      source_hospital_id: row.source_hospital_id ?? row.hospital_id,
      source_hospital_name: row.source_hospital_name ?? null,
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
       hp.id AS link_id, hp.hospital_id, hp.patient_id, CASE WHEN hp.hospital_id = $1 THEN hp.local_mrn END AS local_mrn,
       hp.relation_type, hp.status AS link_status, hp.first_visit_at, hp.last_visit_at,
       ch.name AS source_hospital_name,
       p.created_by_hospital_id AS source_hospital_id,
       (p.created_by_hospital_id IS NOT NULL AND p.created_by_hospital_id <> $1) AS is_shared
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     LEFT JOIN hospitals ch ON ch.id = p.created_by_hospital_id
     WHERE hp.hospital_id = $1 AND hp.patient_id = $2 AND hp.status <> 'revoked'`,
    [hospitalId, patientId]
  );

  return mapLinkedRow(rows[0]);
}

async function getAccessiblePatient(hospitalId, patientId) {
  const sharedAccess = nationalAccessSql({
    currentHospital: '$1',
    patient: '$2',
    ownerHospital: 'hp.hospital_id',
  });
  const { rows } = await pool.query(
    `SELECT
       p.id, p.phip_id, p.national_id_type, p.full_name, p.father_or_guardian,
       p.date_of_birth, p.gender, p.blood_group, p.phone, p.city,
       p.created_by_hospital_id, p.created_at, p.updated_at,
       hp.id AS link_id, hp.hospital_id, hp.patient_id, CASE WHEN hp.hospital_id = $1 THEN hp.local_mrn END AS local_mrn,
       hp.relation_type, hp.status AS link_status, hp.first_visit_at, hp.last_visit_at,
       ch.name AS source_hospital_name,
       p.created_by_hospital_id AS source_hospital_id,
       (p.created_by_hospital_id IS NOT NULL AND p.created_by_hospital_id <> $1) AS is_shared
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     LEFT JOIN hospitals ch ON ch.id = p.created_by_hospital_id
     WHERE hp.patient_id = $2 AND hp.status <> 'revoked'
       AND (hp.hospital_id = $1 OR ${sharedAccess})
     ORDER BY (hp.hospital_id = $1) DESC, hp.hospital_id ASC
     LIMIT 1`,
    [hospitalId, patientId]
  );

  return mapLinkedRow(rows[0]);
}

async function ensureHospitalLink(client, hospitalId, patientId, relationType = 'treating') {
  const db = client || pool;
  await db.query(
    `INSERT INTO hospital_patients (hospital_id, patient_id, relation_type)
     VALUES ($1, $2, $3)
     ON CONFLICT (hospital_id, patient_id) DO NOTHING`,
    [hospitalId, patientId, relationType]
  );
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
      `SELECT ${PATIENT_COLUMNS},
              to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth_text
       FROM patients
       WHERE national_id_type = $1 AND national_id_hash = $2`,
      [nationalIdType, nationalIdHash]
    );
    patient = existing.rows[0];
  }

  const relationType = patient.created_by_hospital_id === hospitalId ? 'registered' : 'treating';

  const existingLink = await client.query(
    `SELECT ${LINK_COLUMNS}
     FROM hospital_patients
     WHERE hospital_id = $1 AND patient_id = $2`,
    [hospitalId, patient.id]
  );

  let link = existingLink.rows[0] || null;

  if (!link) {
    // Linking an existing national identity requires the submitted demographics to
    // match. This raises CNIC-only enumeration from a single guess to three data
    // points and avoids silently binding a hospital to a stranger's record.
    if (alreadyExisted) {
      const sameName = normalizeName(patient.full_name) === normalizeName(fullName);
      const sameDob = String(patient.date_of_birth_text || '') === String(dateOfBirth || '');
      const sameGender = !patient.gender || !gender || patient.gender === gender;

      if (!sameName || !sameDob || !sameGender) {
        const err = new Error('Patient details could not be verified');
        err.statusCode = 409;
        err.code = 'PATIENT_LINK_VERIFICATION_FAILED';
        throw err;
      }
    }

    const insertLink = await client.query(
      `INSERT INTO hospital_patients (hospital_id, patient_id, local_mrn, relation_type)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (hospital_id, patient_id) DO NOTHING
       RETURNING ${LINK_COLUMNS}`,
      [hospitalId, patient.id, localMrn, relationType]
    );

    link = insertLink.rows[0] || null;
    if (!link) {
      const racedLink = await client.query(
        `SELECT ${LINK_COLUMNS}
         FROM hospital_patients
         WHERE hospital_id = $1 AND patient_id = $2`,
        [hospitalId, patient.id]
      );
      link = racedLink.rows[0];
    }
  }

  return { patient, link, alreadyExisted };
}

function buildListConditions(hospitalId, { search, status, includeShared = true }) {
  const conditions = ["hp.status <> 'revoked'"];
  const values = [hospitalId];

  if (includeShared) {
    const sharedAccess = nationalAccessSql({
      currentHospital: '$1',
      patient: 'hp.patient_id',
      ownerHospital: 'hp.hospital_id',
    });
    conditions.push(`(hp.hospital_id = $1 OR (
      ${sharedAccess}
      AND NOT EXISTS (
        SELECT 1
        FROM hospital_patients own
        WHERE own.patient_id = hp.patient_id
          AND own.hospital_id = $1
          AND own.status <> 'revoked'
      )
    ))`);
  } else {
    conditions.push('hp.hospital_id = $1');
  }

  if (status) {
    values.push(status);
    conditions.push(`hp.status = $${values.length}`);
  }

  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(p.full_name ILIKE ${placeholder} OR p.phip_id ILIKE ${placeholder} OR (hp.hospital_id = $1 AND hp.local_mrn ILIKE ${placeholder}))`
    );
  }

  return { conditions, values };
}

async function listLinkedPatients(
  hospitalId,
  { search, status, limit = 50, offset = 0, orderBy = 'visits', includeShared = true } = {}
) {
  const { conditions, values } = buildListConditions(hospitalId, {
    search,
    status,
    includeShared,
  });

  values.push(limit, offset);

  const order = orderBy === 'created'
    ? 'created_at DESC, id DESC'
    : 'last_visit_at DESC NULLS LAST, first_visit_at DESC, id DESC';

  // DISTINCT ON prevents multi-hospital records for a single patient from
  // appearing as duplicate identities. Prefer the hospital's own link.
  const { rows } = await pool.query(
    `WITH chosen AS (
       SELECT DISTINCT ON (p.id)
         p.id, p.phip_id, p.full_name, p.date_of_birth, p.gender, p.created_at,
         CASE WHEN hp.hospital_id = $1 THEN hp.local_mrn END AS local_mrn,
         hp.relation_type, hp.status, hp.first_visit_at, hp.last_visit_at,
         p.created_by_hospital_id AS source_hospital_id,
         ch.name AS source_hospital_name,
         (p.created_by_hospital_id IS NOT NULL AND p.created_by_hospital_id <> $1) AS is_shared
       FROM hospital_patients hp
       JOIN patients p ON p.id = hp.patient_id
       LEFT JOIN hospitals ch ON ch.id = p.created_by_hospital_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.id, (hp.hospital_id = $1) DESC,
                hp.last_visit_at DESC NULLS LAST, hp.first_visit_at DESC
     )
     SELECT * FROM chosen ORDER BY ${order}
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return rows;
}

async function countLinkedPatients(hospitalId, { search, status, includeShared = true } = {}) {
  const { conditions, values } = buildListConditions(hospitalId, {
    search,
    status,
    includeShared,
  });

  const { rows } = await pool.query(
    `SELECT COUNT(DISTINCT hp.patient_id)::int AS total
     FROM hospital_patients hp
     JOIN patients p ON p.id = hp.patient_id
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows[0].total;
}

async function countNetworkPatients(hospitalId) {
  const access = nationalAccessSql({
    currentHospital: '$1', patient: 'p.id', ownerHospital: 'p.created_by_hospital_id',
  });
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE p.created_by_hospital_id = $1)::int AS registered_patients,
       COUNT(*) FILTER (WHERE ${access})::int AS national_patients,
       COUNT(*) FILTER (WHERE p.created_by_hospital_id <> $1 AND ${access})::int AS other_hospital_patients
     FROM patients p`,
    [hospitalId]
  );
  return rows[0];
}

async function getPatientCounts(hospitalId, patientId) {
  const recordAccess = nationalAccessSql({
    currentHospital: '$1', patient: 'hr.patient_id', ownerHospital: 'hr.hospital_id',
  });
  const prescriptionAccess = nationalAccessSql({
    currentHospital: '$1', patient: 'pr.patient_id', ownerHospital: 'pr.hospital_id',
  });
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM hospital_records hr
        WHERE hr.patient_id=$2 AND hr.deleted_at IS NULL
          AND (hr.hospital_id=$1 OR (${recordAccess}))) AS records,
       (SELECT COUNT(*)::int FROM prescriptions pr
        WHERE pr.patient_id=$2 AND pr.deleted_at IS NULL
          AND (pr.hospital_id=$1 OR (${prescriptionAccess}))) AS prescriptions`,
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
  countNetworkPatients,
  getLinkedPatient,
  getAccessiblePatient,
  ensureHospitalLink,
  registerOrLink,
  listLinkedPatients,
  countLinkedPatients,
  getPatientCounts,
  updatePatient,
  updateLink,
};
