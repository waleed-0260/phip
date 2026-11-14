const crypto = require('crypto');
const { ValidationError, NATIONAL_ID_TYPES } = require('./validators');

function normalizeNationalId(type, value) {
  if (!NATIONAL_ID_TYPES.includes(type)) {
    throw new ValidationError(`national_id_type must be one of: ${NATIONAL_ID_TYPES.join(', ')}`);
  }

  const raw = typeof value === 'string' ? value.replace(/[\s-]/g, '') : '';
  if (!raw) {
    throw new ValidationError('national_id is required');
  }

  if (type === 'CNIC' || type === 'B_FORM') {
    if (!/^\d{13}$/.test(raw)) {
      throw new ValidationError(`${type} must be exactly 13 digits`);
    }
    return raw;
  }

  if (!/^[A-Za-z0-9]{6,12}$/.test(raw)) {
    throw new ValidationError('PASSPORT must be 6-12 alphanumeric characters');
  }
  return raw.toUpperCase();
}

function hashNationalId(type, normalizedValue) {
  const secret = process.env.PATIENT_ID_HMAC_SECRET;
  if (!secret) {
    throw new Error('PATIENT_ID_HMAC_SECRET is not configured');
  }

  return crypto
    .createHmac('sha256', secret)
    .update(`${type}:${normalizedValue}`)
    .digest('hex');
}

module.exports = { normalizeNationalId, hashNationalId };
