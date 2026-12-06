const assert = require('assert');

function makeKv() {
  const m = new Map();
  return {
    m,
    async get(key) { return m.has(key) ? m.get(key) : null; },
    async put(key, value) { m.set(key, value); },
    async delete(key) { m.delete(key); },
  };
}

async function main() {
  const kv = makeKv();
  globalThis.__cfEnv = { OTP_KV: kv, OTP_SECRET: 'test-secret' };
  delete require.cache[require.resolve('../utils/otpStore')];
  const { requestOtp, verifyOtp } = require('../utils/otpStore');

  const email = 'Test@Example.com';
  const send = await requestOtp(email);
  assert.equal(send.ok, true);
  assert.match(send.code, /^\d{6}$/);
  assert.equal(send.expiresInSeconds, 600);

  const bad = await verifyOtp(email, '000000');
  assert.equal(bad.status, 'invalid');

  for (let i = 0; i < 3; i++) await verifyOtp(email, '000000'); // 2nd-4th wrong (1st above)
  const tooMany = await verifyOtp(email, '000000'); // 5th wrong => too_many
  assert.equal(tooMany.status, 'too_many');

  const missing = await verifyOtp(email, '123456');
  assert.equal(missing.status, 'not_found');

  const send2 = await requestOtp('ok@example.com');
  const ok = await verifyOtp('ok@example.com', send2.code);
  assert.equal(ok.status, 'ok');

  const send3 = await requestOtp('old@example.com');
  const raw = JSON.parse(await kv.get('otp:old@example.com'));
  raw.expiresAt = Date.now() - 1000;
  await kv.put('otp:old@example.com', JSON.stringify(raw));
  const expired = await verifyOtp('old@example.com', send3.code);
  assert.equal(expired.status, 'expired');

  const none = await verifyOtp('never@example.com', '123456');
  assert.equal(none.status, 'not_found');

  console.log('otpStore tests passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
