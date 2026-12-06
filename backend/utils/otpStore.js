const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const OTP_PREFIX = 'otp:';
const localFallback = new Map(); // local-dev fallback only; Workers should use OTP_KV

function getEnv(env) {
  return env || globalThis.__cfEnv || process.env;
}

function getOtpKv(env) {
  const e = getEnv(env);
  const kv = e && e.OTP_KV;
  if (kv && typeof kv.get === 'function' && typeof kv.put === 'function') return kv;
  const isWorker = !!globalThis.__cfEnv;
  const isProd = String((e && e.NODE_ENV) || process.env.NODE_ENV || '').toLowerCase() === 'production';
  if (isWorker || isProd) {
    throw new Error('OTP_KV binding is not configured');
  }
  return null;
}

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function hashOtp(email, code, env) {
  const secret = getEnv(env).OTP_SECRET;
  if (!secret) {
    throw new Error('OTP_SECRET is not configured');
  }

  return crypto
    .createHmac('sha256', String(secret))
    .update(`${normalizeEmail(email)}:${code}`)
    .digest('hex');
}

function otpKey(email) {
  return `${OTP_PREFIX}${normalizeEmail(email)}`;
}

async function readEntry(email, env) {
  const key = otpKey(email);
  const kv = getOtpKv(env);
  if (!kv) {
    const entry = localFallback.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      localFallback.delete(key);
      return null;
    }
    return entry;
  }
  const raw = await kv.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeEntry(email, entry, env) {
  const key = otpKey(email);
  const kv = getOtpKv(env);
  if (!kv) {
    localFallback.set(key, entry);
    return;
  }
  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: Math.max(60, Math.ceil(OTP_TTL_MS / 1000)),
  });
}

async function deleteEntry(email, env) {
  const key = otpKey(email);
  const kv = getOtpKv(env);
  if (!kv) {
    localFallback.delete(key);
    return;
  }
  await kv.delete(key);
}

async function requestOtp(email, env) {
  const normalizedEmail = normalizeEmail(email);
  const now = Date.now();
  const existing = await readEntry(normalizedEmail, env);

  if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000),
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  await writeEntry(
    normalizedEmail,
    {
      hash: hashOtp(normalizedEmail, code, env),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
    },
    env
  );

  return { ok: true, code, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
}

async function verifyOtp(email, providedCode, env) {
  const normalizedEmail = normalizeEmail(email);
  const entry = await readEntry(normalizedEmail, env);
  const code = String(providedCode);

  console.log('otp debug', { found: !!entry, expiresAt: entry?.expiresAt ?? null, now: Date.now() });

  if (!entry) {
    return { status: 'not_found' };
  }

  if (Date.now() > entry.expiresAt) {
    await deleteEntry(normalizedEmail, env);
    return { status: 'expired' };
  }

  if (!/^\d{6}$/.test(code)) {
    return { status: 'invalid' };
  }

  const expectedHash = hashOtp(normalizedEmail, code, env);
  const expected = Buffer.from(entry.hash, 'hex');
  const actual = Buffer.from(expectedHash, 'hex');
  const matches =
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (matches) {
    await deleteEntry(normalizedEmail, env);
    return { status: 'ok' };
  }

  if (entry.attempts >= MAX_ATTEMPTS - 1) {
    await deleteEntry(normalizedEmail, env);
    return { status: 'too_many' };
  }

  entry.attempts += 1;
  await writeEntry(normalizedEmail, entry, env);
  return { status: 'invalid' };
}

module.exports = { requestOtp, verifyOtp };
