const pool = require('../config/db');
const { escapeLike } = require('../utils/validators');
const shareRequestModel = require('./shareRequestModel');

const PRESCRIPTION_COLUMNS = `
  id, patient_id, hospital_id, record_id, doctor_name, diagnosis, notes,
  prescribed_at, deleted_at
`;

const ITEM_COLUMNS = `
  id, prescription_id, medicine_name, dosage, frequency, duration_days, instructions
`;

const PRESCRIPTION_UPDATABLE_FIELDS = {
  doctor_name: 'doctor_name',
  diagnosis: 'diagnosis',
  notes: 'notes',
};

async function getItemsForPrescriptionIds(ids) {
  const grouped = new Map();
  if (!ids || ids.length === 0) {
    return grouped;
  }

  const { rows } = await pool.query(
    `SELECT ${ITEM_COLUMNS}
     FROM prescription_items
     WHERE prescription_id = ANY($1::int[])
     ORDER BY id ASC`,
    [ids]
  );

  for (const row of rows) {
    if (!grouped.has(row.prescription_id)) {
      grouped.set(row.prescription_id, []);
    }
    grouped.get(row.prescription_id).push(row);
  }

  return grouped;
}

async function attachItems(rows) {
  const itemsByPrescription = await getItemsForPrescriptionIds(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    items: itemsByPrescription.get(row.id) || [],
  }));
}

function buildListFilters(hospitalId, search) {
  const conditions = ['pr.hospital_id = $1', 'pr.deleted_at IS NULL'];
  const values = [hospitalId];

  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(p.full_name ILIKE ${placeholder}
        OR p.phip_id ILIKE ${placeholder}
        OR pr.doctor_name ILIKE ${placeholder}
        OR EXISTS (
          SELECT 1 FROM prescription_items pi
          WHERE pi.prescription_id = pr.id AND pi.medicine_name ILIKE ${placeholder}
        ))`
    );
  }

  return { conditions, values };
}

async function listByHospital(hospitalId, { search, limit, offset } = {}) {
  const { conditions, values } = buildListFilters(hospitalId, search);

  values.push(limit, offset);

  const { rows } = await pool.query(
    `SELECT
       ${PRESCRIPTION_COLUMNS
         .split(',')
         .map((column) => `pr.${column.trim()}`)
         .join(', ')},
       p.phip_id, p.full_name AS patient_full_name
     FROM prescriptions pr
     JOIN patients p ON p.id = pr.patient_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pr.prescribed_at DESC, pr.id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return attachItems(rows);
}

async function countByHospital(hospitalId, { search } = {}) {
  const { conditions, values } = buildListFilters(hospitalId, search);

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM prescriptions pr
     JOIN patients p ON p.id = pr.patient_id
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows[0].total;
}

async function listByPatient(hospitalId, patientId, { limit, offset } = {}) {
  const { rows } = await pool.query(
    `SELECT ${PRESCRIPTION_COLUMNS}
     FROM prescriptions
     WHERE hospital_id = $1 AND patient_id = $2 AND deleted_at IS NULL
     ORDER BY prescribed_at DESC, id DESC
     LIMIT $3 OFFSET $4`,
    [hospitalId, patientId, limit, offset]
  );

  return attachItems(rows);
}

async function countByPatient(hospitalId, patientId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM prescriptions
     WHERE hospital_id = $1 AND patient_id = $2 AND deleted_at IS NULL`,
    [hospitalId, patientId]
  );

  return rows[0].total;
}

const ACCESSIBLE_CONDITIONS = `
  p.patient_id = $1
  AND p.deleted_at IS NULL
  AND (
    p.hospital_id = $2
    OR ${shareRequestModel.hasActiveShareSql({
      currentHospital: '$2',
      patient: 'p.patient_id',
      ownerHospital: 'p.hospital_id',
    })}
  )
`;

async function listAccessibleForPatient(patientId, hospitalId, { limit, offset } = {}) {
  const values = [patientId, hospitalId];
  let pagination = '';

  if (limit !== undefined && offset !== undefined) {
    values.push(limit, offset);
    pagination = 'LIMIT $3 OFFSET $4';
  }

  const { rows } = await pool.query(
    `SELECT p.*, h.name AS issuing_hospital_name, (p.hospital_id <> $2) AS is_shared
     FROM prescriptions p
     JOIN hospitals h ON h.id = p.hospital_id
     WHERE ${ACCESSIBLE_CONDITIONS}
     ORDER BY p.prescribed_at DESC ${pagination}`,
    values
  );

  return attachItems(rows);
}

async function countAccessibleForPatient(patientId, hospitalId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM prescriptions p
     WHERE ${ACCESSIBLE_CONDITIONS}`,
    [patientId, hospitalId]
  );

  return rows[0].total;
}

async function findAccessibleById(id, hospitalId) {
  const { rows } = await pool.query(
    `SELECT
       p.*, pt.phip_id, pt.full_name AS patient_full_name,
       h.name AS issuing_hospital_name, (p.hospital_id <> $2) AS is_shared
     FROM prescriptions p
     JOIN patients pt ON pt.id = p.patient_id
     JOIN hospitals h ON h.id = p.hospital_id
      WHERE p.id = $1 AND p.deleted_at IS NULL
        AND (
          p.hospital_id = $2
          OR ${shareRequestModel.hasActiveShareSql({
            currentHospital: '$2',
            patient: 'p.patient_id',
            ownerHospital: 'p.hospital_id',
          })}
        )`,
    [id, hospitalId]
  );

  const [row] = await attachItems(rows);
  return row || null;
}

async function findByIdForHospital(id, hospitalId) {
  const { rows } = await pool.query(
    `SELECT
       ${PRESCRIPTION_COLUMNS
         .split(',')
         .map((column) => `pr.${column.trim()}`)
         .join(', ')},
       p.phip_id, p.full_name AS patient_full_name
     FROM prescriptions pr
     JOIN patients p ON p.id = pr.patient_id
     WHERE pr.id = $1 AND pr.hospital_id = $2 AND pr.deleted_at IS NULL`,
    [id, hospitalId]
  );

  if (!rows[0]) {
    return null;
  }

  const [withItems] = await attachItems(rows);
  return withItems;
}

async function createPrescription(client, data) {
  const { patientId, hospitalId, recordId, doctorName, diagnosis, notes } = data;

  const { rows } = await client.query(
    `INSERT INTO prescriptions
       (patient_id, hospital_id, record_id, doctor_name, diagnosis, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${PRESCRIPTION_COLUMNS}`,
    [patientId, hospitalId, recordId || null, doctorName, diagnosis, notes]
  );

  return rows[0];
}

async function createItems(client, prescriptionId, items) {
  const created = [];

  for (const item of items) {
    const { rows } = await client.query(
      `INSERT INTO prescription_items
         (prescription_id, medicine_name, dosage, frequency, duration_days, instructions)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${ITEM_COLUMNS}`,
      [
        prescriptionId,
        item.medicineName,
        item.dosage,
        item.frequency,
        item.durationDays,
        item.instructions,
      ]
    );
    created.push(rows[0]);
  }

  return created;
}

async function updatePrescription(client, id, hospitalId, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(PRESCRIPTION_UPDATABLE_FIELDS)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return null;
  }

  values.push(id, hospitalId);

  const { rows } = await client.query(
    `UPDATE prescriptions
     SET ${assignments.join(', ')}
     WHERE id = $${values.length - 1} AND hospital_id = $${values.length}
       AND deleted_at IS NULL
     RETURNING ${PRESCRIPTION_COLUMNS}`,
    values
  );

  return rows[0] || null;
}

async function replaceItems(client, prescriptionId, items) {
  await client.query('DELETE FROM prescription_items WHERE prescription_id = $1', [prescriptionId]);
  return createItems(client, prescriptionId, items);
}

async function softDelete(id, hospitalId) {
  const { rows } = await pool.query(
    `UPDATE prescriptions
     SET deleted_at = NOW()
     WHERE id = $1 AND hospital_id = $2 AND deleted_at IS NULL
     RETURNING ${PRESCRIPTION_COLUMNS}`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

module.exports = {
  listByHospital,
  countByHospital,
  listByPatient,
  countByPatient,
  listAccessibleForPatient,
  countAccessibleForPatient,
  findAccessibleById,
  findByIdForHospital,
  createPrescription,
  createItems,
  updatePrescription,
  replaceItems,
  softDelete,
};
