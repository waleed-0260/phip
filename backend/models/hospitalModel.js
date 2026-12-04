const pool = require('../config/db');
const { HOSPITAL_STATUS } = require('../constants/hospitalStatus');

const PUBLIC_COLUMNS = `
  id, name, city, province, district, owner_name, license_number,
  status, rejection_reason, reviewed_by, reviewed_at, password_changed_at,
  created_at, updated_at
`;

const ADMIN_COLUMNS = `
  h.id, h.name, h.city, h.province, h.district, h.owner_name, h.license_number,
  h.status, h.rejection_reason, h.reviewed_by, h.reviewed_at, h.created_at, h.updated_at,
  r.name AS reviewed_by_name, r.email AS reviewed_by_email
`;

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildAdminFilters({ status, search }) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`h.status = $${values.length}`);
  }

  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(h.name ILIKE ${placeholder}
        OR h.license_number ILIKE ${placeholder}
        OR h.city ILIKE ${placeholder}
        OR h.owner_name ILIKE ${placeholder})`
    );
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  };
}

async function createHospital(data) {
  const { name, city, province, district, ownerName, licenseNumber, passwordHash, email } = data;

  const { rows } = await pool.query(
    `INSERT INTO hospitals
       (name, city, province, district, owner_name, license_number, password_hash, status, email, email_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
     RETURNING ${PUBLIC_COLUMNS}`,
    [name, city, province, district, ownerName, licenseNumber, passwordHash, HOSPITAL_STATUS.PENDING, email]
  );

  return rows[0];
}

async function findByLicenseNumber(licenseNumber, includePassword = false) {
  const columns = includePassword ? `${PUBLIC_COLUMNS}, password_hash` : PUBLIC_COLUMNS;

  const { rows } = await pool.query(
    `SELECT ${columns} FROM hospitals WHERE license_number = $1`,
    [licenseNumber]
  );

  return rows[0] || null;
}

async function findByLicenseAndVerifiedEmail(licenseNumber, email) {
  const { rows } = await pool.query(
    `SELECT id, name, email
     FROM hospitals
     WHERE license_number = $1
       AND LOWER(email) = LOWER($2)
       AND email_verified = TRUE
     LIMIT 1`,
    [licenseNumber, email]
  );

  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM hospitals WHERE id = $1`,
    [id]
  );

  return rows[0] || null;
}

async function findByIdForAdmin(id) {
  const { rows } = await pool.query(
    `SELECT ${ADMIN_COLUMNS}
     FROM hospitals h
     LEFT JOIN hospital_users r ON r.id = h.reviewed_by
     WHERE h.id = $1`,
    [id]
  );

  return rows[0] || null;
}

async function listForAdmin({ status, search, limit = 20, offset = 0 } = {}) {
  const { where, values } = buildAdminFilters({ status, search });

  values.push(limit);
  const limitPlaceholder = `$${values.length}`;
  values.push(offset);
  const offsetPlaceholder = `$${values.length}`;

  const { rows } = await pool.query(
    `SELECT ${ADMIN_COLUMNS}
     FROM hospitals h
     LEFT JOIN hospital_users r ON r.id = h.reviewed_by
     ${where}
     ORDER BY h.created_at DESC, h.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    values
  );

  return rows;
}

async function countForAdmin({ status, search } = {}) {
  const { where, values } = buildAdminFilters({ status, search });

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM hospitals h ${where}`,
    values
  );

  return rows[0].total;
}

async function setReviewStatus(id, { status, rejectionReason = null, reviewedBy = null }) {
  const { rows } = await pool.query(
    `UPDATE hospitals
     SET status = $2,
         rejection_reason = $3,
         reviewed_by = $4,
         reviewed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, status, rejectionReason, reviewedBy]
  );

  return rows[0] || null;
}

const UPDATABLE_FIELDS = {
  name: 'name',
  city: 'city',
  province: 'province',
  district: 'district',
  ownerName: 'owner_name',
};

async function updateHospital(id, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(UPDATABLE_FIELDS)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return findById(id);
  }

  values.push(id);

  const { rows } = await pool.query(
    `UPDATE hospitals
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING ${PUBLIC_COLUMNS}`,
    values
  );

  return rows[0] || null;
}

module.exports = {
  createHospital,
  findByLicenseNumber,
  findByLicenseAndVerifiedEmail,
  findById,
  findByIdForAdmin,
  listForAdmin,
  countForAdmin,
  setReviewStatus,
  updateHospital,
};
