const crypto = require('crypto');
const pool = require('../config/db');

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function hashOtp(email, code) {
  const secret = process.env.OTP_SECRET;
  if (!secret) throw new Error('OTP_SECRET is not configured');
  return crypto.createHmac('sha256', secret).update(normalizeEmail(email) + ':' + code).digest('hex');
}

async function requestOtp(email) {
  const normalizedEmail = normalizeEmail(email);
  const code = String(crypto.randomInt(100000, 1000000));
  const result = await pool.query(
    `INSERT INTO email_verification_otps (email, otp_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes', 0, NOW())
     ON CONFLICT (email) DO UPDATE SET
       otp_hash = EXCLUDED.otp_hash, expires_at = EXCLUDED.expires_at,
       attempts = 0, last_sent_at = EXCLUDED.last_sent_at
     WHERE email_verification_otps.last_sent_at <= NOW() - INTERVAL '60 seconds'
     RETURNING email`,
    [normalizedEmail, hashOtp(normalizedEmail, code)]
  );
  if (!result.rows.length) return { ok: false, retryAfterSeconds: 60 };
  return { ok: true, code, expiresInSeconds: OTP_TTL_MS / 1000 };
}

async function verifyOtp(email, providedCode) {
  const normalizedEmail = normalizeEmail(email);
  const code = String(providedCode);
  if (!/^\d{6}$/.test(code)) return { status: 'invalid' };
  const actual = Buffer.from(hashOtp(normalizedEmail, code), 'hex');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT otp_hash, attempts, expires_at <= clock_timestamp() AS expired FROM email_verification_otps WHERE email = $1 FOR UPDATE',
      [normalizedEmail]
    );
    const entry = rows[0];
    let status;
    if (!entry || entry.expired) {
      status = 'expired';
    } else if (entry.attempts >= MAX_ATTEMPTS) {
      status = 'too_many';
    } else {
      const expected = Buffer.from(entry.otp_hash, 'hex');
      if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) {
        await client.query('UPDATE email_verification_otps SET expires_at = clock_timestamp() WHERE email = $1', [normalizedEmail]);
        status = 'ok';
      } else {
        await client.query('UPDATE email_verification_otps SET attempts = attempts + 1 WHERE email = $1', [normalizedEmail]);
        status = entry.attempts + 1 >= MAX_ATTEMPTS ? 'too_many' : 'invalid';
      }
    }
    await client.query('COMMIT');
    return { status };
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* preserve original error */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { requestOtp, verifyOtp };
