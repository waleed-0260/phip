const jwt = require('jsonwebtoken');

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function signToken(hospital, staff = null) {
  const payload = { id: hospital.id, licenseNumber: hospital.license_number };

  if (staff) {
    payload.staffId = staff.id;
    payload.sessionVersion = staff.session_version;
  }

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function signEmailVerificationToken(email) {
  const secret = process.env.EMAIL_VERIFY_JWT_SECRET;
  if (!secret) {
    throw new Error('EMAIL_VERIFY_JWT_SECRET is not configured');
  }

  return jwt.sign(
    { email: normalizeEmail(email), purpose: 'hospital-email-verified' },
    secret,
    { expiresIn: '15m' }
  );
}

function verifyEmailVerificationToken(token, email) {
  const secret = process.env.EMAIL_VERIFY_JWT_SECRET;
  if (!secret || typeof token !== 'string') {
    return false;
  }

  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return (
      payload &&
      payload.purpose === 'hospital-email-verified' &&
      payload.email === normalizeEmail(email)
    );
  } catch {
    return false;
  }
}

module.exports = {
  signToken,
  signEmailVerificationToken,
  verifyEmailVerificationToken,
};
