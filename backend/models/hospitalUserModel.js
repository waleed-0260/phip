const pool = require('../config/db');

const PUBLIC_COLUMNS = `
  id, hospital_id, hospital_name, name, email, role, status, created_at, updated_at
`;

async function createUser({ hospitalId, hospitalName, name, email, passwordHash, role }) {
  const { rows } = await pool.query(
    `INSERT INTO hospital_users (hospital_id, hospital_name, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${PUBLIC_COLUMNS}`,
    [hospitalId, hospitalName, name, email, passwordHash, role]
  );

  return rows[0];
}

async function findByEmail(email) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM hospital_users
     WHERE LOWER(email) = LOWER($1) AND status = 'active'
     LIMIT 1`,
    [email]
  );

  return rows[0] || null;
}

async function findAdminByEmail(email) {
  const { rows } = await pool.query(
    `SELECT *
     FROM hospital_users
     WHERE LOWER(email) = LOWER($1)
       AND role = 'admin'
       AND status = 'active'
       AND is_platform_admin = TRUE
     LIMIT 1`,
    [email]
  );

  return rows[0] || null;
}

async function findByLogin({ email, hospitalName, role }) {
  const { rows } = await pool.query(
    `SELECT *
     FROM hospital_users
     WHERE LOWER(email) = LOWER($1)
       AND LOWER(hospital_name) = LOWER($2)
       AND role = $3
       AND status = 'active'
     LIMIT 1`,
    [email, hospitalName, role]
  );

  return rows[0] || null;
}

async function findByIdForHospital(id, hospitalId) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}, is_platform_admin, session_version
     FROM hospital_users
     WHERE id = $1 AND hospital_id = $2 AND status = 'active'`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

async function listByHospital(hospitalId) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM hospital_users
     WHERE hospital_id = $1
     ORDER BY id ASC`,
    [hospitalId]
  );

  return rows;
}

async function countByHospital(hospitalId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM hospital_users
     WHERE hospital_id = $1`,
    [hospitalId]
  );

  return rows[0].total;
}

async function updateRole(id, hospitalId, role) {
  const { rows } = await pool.query(
    `UPDATE hospital_users
     SET role = $3, session_version = session_version + 1, updated_at = NOW()
     WHERE id = $1 AND hospital_id = $2 AND status = 'active' AND is_platform_admin = FALSE
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, hospitalId, role]
  );

  return rows[0] || null;
}

async function deactivateUser(id, hospitalId) {
  const { rows } = await pool.query(
    `UPDATE hospital_users
     SET status = 'inactive', session_version = session_version + 1, updated_at = NOW()
     WHERE id = $1 AND hospital_id = $2 AND status = 'active' AND is_platform_admin = FALSE
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

module.exports = {
  createUser,
  findByEmail,
  findAdminByEmail,
  findByLogin,
  findByIdForHospital,
  listByHospital,
  countByHospital,
  updateRole,
  deactivateUser,
};
