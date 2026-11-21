const pool = require('../config/db');

const PUBLIC_COLUMNS = `
  id, hospital_id, name, email, role, status, created_at, updated_at
`;

async function createUser({ hospitalId, name, email, passwordHash, role }) {
  const { rows } = await pool.query(
    `INSERT INTO hospital_users (hospital_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${PUBLIC_COLUMNS}`,
    [hospitalId, name, email, passwordHash, role]
  );

  return rows[0];
}

async function findByEmail(email, includePassword = false) {
  const columns = includePassword ? `${PUBLIC_COLUMNS}, password_hash` : PUBLIC_COLUMNS;

  const { rows } = await pool.query(
    `SELECT ${columns}
     FROM hospital_users
     WHERE lower(email) = lower($1) AND status = 'active'`,
    [email]
  );

  return rows[0] || null;
}

async function findByIdForHospital(id, hospitalId) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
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
     SET role = $3, updated_at = NOW()
     WHERE id = $1 AND hospital_id = $2
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, hospitalId, role]
  );

  return rows[0] || null;
}

async function deactivateUser(id, hospitalId) {
  const { rows } = await pool.query(
    `UPDATE hospital_users
     SET status = 'inactive', updated_at = NOW()
     WHERE id = $1 AND hospital_id = $2
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, hospitalId]
  );

  return rows[0] || null;
}

module.exports = {
  createUser,
  findByEmail,
  findByIdForHospital,
  listByHospital,
  countByHospital,
  updateRole,
  deactivateUser,
};
