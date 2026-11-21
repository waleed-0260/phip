const NATIONAL_ID_TYPES = ['CNIC', 'B_FORM', 'PASSPORT'];
const GENDERS = ['male', 'female', 'other'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RECORD_STATUSES = ['active', 'pending', 'archived'];
const LINK_STATUSES = ['active', 'discharged', 'revoked'];
const EDITABLE_LINK_STATUSES = ['active', 'discharged'];

const { isRole } = require('../constants/roles');


class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function parsePositiveInt(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeNationalIdType(value) {
  const type = cleanString(value) || 'CNIC';
  if (!NATIONAL_ID_TYPES.includes(type)) {
    throw new ValidationError(`national_id_type must be one of: ${NATIONAL_ID_TYPES.join(', ')}`);
  }
  return type;
}

function validateFullName(value) {
  const name = cleanString(value);
  if (name.length < 2 || name.length > 255) {
    throw new ValidationError('full_name must be between 2 and 255 characters');
  }
  return name;
}

function validateDateOfBirth(value) {
  if (value === undefined || value === null || cleanString(value) === '') {
    throw new ValidationError('date_of_birth is required');
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError('date_of_birth must be a valid date');
  }

  const iso = date.toISOString().slice(0, 10);
  const year = Number(iso.slice(0, 4));
  if (year < 1900) {
    throw new ValidationError('date_of_birth cannot be before 1900');
  }

  const today = new Date().toISOString().slice(0, 10);
  if (iso > today) {
    throw new ValidationError('date_of_birth cannot be in the future');
  }

  return iso;
}

function validateGender(value) {
  if (value === undefined || value === null || cleanString(value) === '') {
    return null;
  }

  const gender = cleanString(value).toLowerCase();
  if (!GENDERS.includes(gender)) {
    throw new ValidationError(`gender must be one of: ${GENDERS.join(', ')}`);
  }
  return gender;
}

function validateBloodGroup(value) {
  if (value === undefined || value === null || cleanString(value) === '') {
    return null;
  }

  const bloodGroup = cleanString(value).toUpperCase();
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new ValidationError(`blood_group must be one of: ${BLOOD_GROUPS.join(', ')}`);
  }
  return bloodGroup;
}

function validatePhone(value) {
  if (value === undefined || value === null || cleanString(value) === '') {
    return null;
  }

  const phone = cleanString(value);
  if (!/^[0-9+\-\s]{7,20}$/.test(phone)) {
    throw new ValidationError('phone must be 7-20 characters using digits, +, - or spaces');
  }
  return phone;
}

function validateOptionalText(value, { field, maxLength }) {
  if (value === undefined || value === null) {
    return null;
  }

  const text = cleanString(value);
  if (!text) {
    return null;
  }

  if (text.length > maxLength) {
    throw new ValidationError(`${field} must be at most ${maxLength} characters`);
  }
  return text;
}

function validateLocalMrn(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const localMrn = cleanString(value);
  if (!localMrn) {
    return null;
  }

  if (localMrn.length > 50) {
    throw new ValidationError('local_mrn must be at most 50 characters');
  }
  return localMrn;
}

function validateTimestamp(value, field = 'timestamp') {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || cleanString(value) === '') {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`${field} must be a valid timestamp`);
  }
  return date;
}

function validateDetails(value) {
  if (value === undefined) {
    return {};
  }

  if (!isPlainObject(value)) {
    throw new ValidationError('details must be a plain object');
  }

  if (Buffer.byteLength(JSON.stringify(value), 'utf8') > 20 * 1024) {
    throw new ValidationError('details must be at most 20KB when serialized');
  }
  return value;
}

function validateRecordStatus(value) {
  const status = value === undefined ? 'active' : cleanString(value);
  if (!RECORD_STATUSES.includes(status)) {
    throw new ValidationError(`status must be one of: ${RECORD_STATUSES.join(', ')}`);
  }
  return status;
}

function validatePrescriptionItems(value) {
  if (!Array.isArray(value)) {
    throw new ValidationError('items must be an array');
  }

  if (value.length < 1 || value.length > 30) {
    throw new ValidationError('items must contain between 1 and 30 entries');
  }

  return value.map((item, index) => {
    if (!isPlainObject(item)) {
      throw new ValidationError(`items[${index}] must be an object`);
    }

    const medicineName = cleanString(item.medicine_name);
    if (!medicineName || medicineName.length > 255) {
      throw new ValidationError(`items[${index}].medicine_name is required and must be at most 255 characters`);
    }

    const dosage = validateOptionalText(item.dosage, {
      field: `items[${index}].dosage`,
      maxLength: 100,
    });
    const frequency = validateOptionalText(item.frequency, {
      field: `items[${index}].frequency`,
      maxLength: 100,
    });

    let durationDays = null;
    if (item.duration_days !== undefined && item.duration_days !== null && item.duration_days !== '') {
      const parsed = Number(item.duration_days);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new ValidationError(`items[${index}].duration_days must be an integer >= 0`);
      }
      durationDays = parsed;
    }

    const instructions =
      item.instructions === undefined || item.instructions === null
        ? null
        : cleanString(item.instructions) || null;

    return {
      medicineName,
      dosage,
      frequency,
      durationDays,
      instructions,
    };
  });
}

function validateEmail(value) {
  const email = cleanString(value).toLowerCase();
  if (email.length < 5 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('email must be a valid email address');
  }
  return email;
}

function validateRole(role) {
  if (!role || typeof role !== 'string') {
    throw new Error('Role is required');
  }

  const normalizedRole = role.trim().toLowerCase();

  if (!isRole(normalizedRole)) {
    throw new Error('Invalid role');
  }

  return normalizedRole;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new ValidationError('password must be between 8 and 128 characters');
  }
  return value;
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

module.exports = {
  NATIONAL_ID_TYPES,
  GENDERS,
  BLOOD_GROUPS,
  RECORD_STATUSES,
  LINK_STATUSES,
  EDITABLE_LINK_STATUSES,
  ValidationError,
  cleanString,
  isPlainObject,
  isUuid,
  parsePositiveInt,
  normalizeNationalIdType,
  validateFullName,
  validateDateOfBirth,
  validateGender,
  validateBloodGroup,
  validatePhone,
  validateOptionalText,
  validateLocalMrn,
  validateTimestamp,
  validateDetails,
  validateRecordStatus,
  validatePrescriptionItems,
  validateEmail,
  validateRole,
  validatePassword,
  escapeLike,
};
