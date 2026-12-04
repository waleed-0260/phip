const pool = require('../config/db');

async function deleteActiveForHospital(hospitalId) {
  await pool.query(
    `DELETE FROM hospital_password_resets
     WHERE hospital_id = $1 AND used_at IS NULL`,
    [hospitalId]
  );
}

async function createToken({ hospitalId, tokenHash, expiresAt }) {
  const { rows } = await pool.query(
    `INSERT INTO hospital_password_resets (hospital_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [hospitalId, tokenHash, expiresAt]
  );

  return rows[0];
}

async function findValidByTokenHash(tokenHash) {
  const { rows } = await pool.query(
    `SELECT r.id, r.hospital_id, r.expires_at, h.name AS hospital_name, h.password_hash
     FROM hospital_password_resets r
     JOIN hospitals h ON h.id = r.hospital_id
     WHERE r.token_hash = $1
       AND r.used_at IS NULL
       AND r.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );

  return rows[0] || null;
}

async function completeReset({ tokenHash, passwordHash }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT id, hospital_id
       FROM hospital_password_resets
       WHERE token_hash = $1
         AND used_at IS NULL
         AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );

    const reset = rows[0];
    if (!reset) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query(
      `UPDATE hospitals
       SET password_hash = $2,
           password_changed_at = date_trunc('second', NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [reset.hospital_id, passwordHash]
    );

    await client.query(
      `UPDATE hospital_password_resets
       SET used_at = NOW()
       WHERE id = $1`,
      [reset.id]
    );

    await client.query(
      `DELETE FROM hospital_password_resets
       WHERE hospital_id = $1 AND id <> $2`,
      [reset.hospital_id, reset.id]
    );

    await client.query('COMMIT');

    return { hospitalId: reset.hospital_id };
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Password reset rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  deleteActiveForHospital,
  createToken,
  findValidByTokenHash,
  completeReset,
};
