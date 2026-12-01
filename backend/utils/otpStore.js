const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const otps = new Map();

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function hashOtp(email, code) {
  const secret = process.env.OTP_SECRET;
  if (!secret) {
    throw new Error('OTP_SECRET is not configured');
  }

  return crypto.createHmac('sha256', secret).update(`${normalizeEmail(email)}:${code}`).digest('hex');
}

function requestOtp(email) {
  const normalizedEmail = normalizeEmail(email);
  const now = Date.now();
  const existing = otps.get(normalizedEmail);

  if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000),
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  otps.set(normalizedEmail, {
    hash: hashOtp(normalizedEmail, code),
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: now,
  });

  return { ok: true, code, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
}

function verifyOtp(email, providedCode) {
  const normalizedEmail = normalizeEmail(email);
  const entry = otps.get(normalizedEmail);
  const code = String(providedCode);

  if (!entry || Date.now() > entry.expiresAt) {
    otps.delete(normalizedEmail);
    return { status: 'expired' };
  }

  if (!/^\d{6}$/.test(code)) {
    return { status: 'invalid' };
  }

  const expectedHash = hashOtp(normalizedEmail, code);
  const expected = Buffer.from(entry.hash, 'hex');
  const actual = Buffer.from(expectedHash, 'hex');
  const matches =
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (matches) {
    otps.delete(normalizedEmail);
    return { status: 'ok' };
  }

  if (entry.attempts >= MAX_ATTEMPTS - 1) {
    otps.delete(normalizedEmail);
    return { status: 'too_many' };
  }

  entry.attempts += 1;
  return { status: 'invalid' };
}

module.exports = { requestOtp, verifyOtp };
