const pool = require('../config/db');

const PUBLIC_COLUMNS = `
  id, name, city, province, district, owner_name, license_number, created_at, updated_at
`;

async function createHospital(data) {
  const { name, city, province, district, ownerName, licenseNumber, passwordHash } = data;

  const { rows } = await pool.query(
    `INSERT INTO hospitals (name, city, province, district, owner_name, license_number, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${PUBLIC_COLUMNS}`,
    [name, city, province, district, ownerName, licenseNumber, passwordHash]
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

async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM hospitals WHERE id = $1`,
    [id]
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

module.exports = { createHospital, findByLicenseNumber, findById, updateHospital };
