require('dotenv').config();

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');
const { HOSPITAL_STATUS } = require('../constants/hospitalStatus');
const { ROLES } = require('../constants/roles');

const SALT_ROUNDS = 12;

const KNOWN_WEAK_PASSWORDS = new Set([
  'admin12345!',
  'password123!',
  'password',
  'changeme',
  'change-me',
  'admin',
]);

function requiredEnv(name) {
  const value = String(process.env[name] || '').trim();
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function assertStrongPassword(password) {
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long');
  }
  if (password.length > 72) {
    throw new Error('ADMIN_PASSWORD must be at most 72 bytes (bcrypt limit)');
  }
  if (KNOWN_WEAK_PASSWORDS.has(password.toLowerCase())) {
    throw new Error('ADMIN_PASSWORD must not be a known default or weak password');
  }
}

async function ensureHospital(client, { name, licenseNumber }) {
  const existing = await client.query(
    `SELECT id, name FROM hospitals WHERE license_number = $1`,
    [licenseNumber]
  );

  if (existing.rows[0]) {
    await client.query(
      `UPDATE hospitals
       SET status = $2, rejection_reason = NULL, updated_at = NOW()
       WHERE id = $1`,
      [existing.rows[0].id, HOSPITAL_STATUS.APPROVED]
    );

    return existing.rows[0];
  }

  const unusableHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), SALT_ROUNDS);

  const { rows } = await client.query(
    `INSERT INTO hospitals
       (name, city, province, district, owner_name, license_number, password_hash, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, name`,
    [
      name,
      'Islamabad',
      'Islamabad Capital Territory',
      'Islamabad',
      'Platform Administration',
      licenseNumber,
      unusableHash,
      HOSPITAL_STATUS.APPROVED,
    ]
  );

  return rows[0];
}

async function upsertAdminUser(client, { hospital, name, email, passwordHash }) {
  const existing = await client.query(
    `SELECT id FROM hospital_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email]
  );

  if (existing.rows[0]) {
    const { rows } = await client.query(
      `UPDATE hospital_users
       SET hospital_id = $2,
           hospital_name = $3,
           name = $4,
           password_hash = $5,
           role = $6,
           status = 'active',
           is_platform_admin = TRUE,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, role, hospital_id, is_platform_admin`,
      [existing.rows[0].id, hospital.id, hospital.name, name, passwordHash, ROLES.ADMIN]
    );
    return rows[0];
  }

  const { rows } = await client.query(
    `INSERT INTO hospital_users
       (hospital_id, hospital_name, name, email, password_hash, role, status, is_platform_admin)
     VALUES ($1, $2, $3, $4, $5, $6, 'active', TRUE)
     RETURNING id, email, role, hospital_id, is_platform_admin`,
    [hospital.id, hospital.name, name, email, passwordHash, ROLES.ADMIN]
  );

  return rows[0];
}

async function main() {
  const email = requiredEnv('ADMIN_EMAIL').toLowerCase();
  const password = requiredEnv('ADMIN_PASSWORD');
  const name = String(process.env.ADMIN_NAME || 'Platform Administrator').trim();
  const hospitalName = String(
    process.env.ADMIN_HOSPITAL_NAME || 'PHIP Platform Administration'
  ).trim();
  const hospitalLicense = String(
    process.env.ADMIN_HOSPITAL_LICENSE || 'PHIP-ADMIN-001'
  ).trim();

  assertStrongPassword(password);

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const hospital = await ensureHospital(client, {
      name: hospitalName,
      licenseNumber: hospitalLicense,
    });

    const admin = await upsertAdminUser(client, {
      hospital,
      name,
      email,
      passwordHash,
    });

    await client.query('COMMIT');

    console.log('Admin account ready.');
    console.log(`  Email:    ${email}`);
    console.log(`  Role:     ${admin.role}`);
    console.log(`  Hospital: ${hospital.name} (id ${hospital.id})`);
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exitCode = 1;
});
