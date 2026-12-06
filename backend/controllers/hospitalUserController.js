const bcrypt = require('bcryptjs');
const auditModel = require('../models/auditModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const { ROLES, ROLE_LIST, isRole } = require('../constants/roles');
const {
  ValidationError,
  parsePositiveInt,
  validateFullName,
  validateEmail,
  validatePassword,
} = require('../utils/validators');

const SALT_ROUNDS = 12;

function validateRole(value) {
  if (!isRole(value)) {
    throw new ValidationError(`role must be one of: ${ROLE_LIST.join(', ')}`);
  }
  return value;
}

function parseUserId(req, res) {
  const userId = parsePositiveInt(req.params.userId);
  if (!userId) {
    res.status(400).json({ message: 'Invalid user id' });
    return null;
  }
  return userId;
}

function handleKnownError(err, res, next) {
  if (err instanceof ValidationError) {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === '23505') {
    return res.status(409).json({ message: 'A staff account with this email already exists' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ message: 'Invalid hospital reference' });
  }
  return next(err);
}

async function recordAudit(req, data) {
  try {
    await auditModel.log({ ...data, actor: auditModel.actorFor(req) });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

async function listRoles(req, res) {
  return res.status(200).json({ roles: ROLE_LIST });
}


async function listUsers(req, res, next) {
  try {
    const users = await hospitalUserModel.listByHospital(req.hospital.id);
    return res.status(200).json({ users });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const name = validateFullName(req.body.name);
    const email = validateEmail(req.body.email);
    const password = validatePassword(req.body.password);
    const role = validateRole(req.body.role);

    const staffCount = await hospitalUserModel.countByHospital(req.hospital.id);
    if (staffCount === 0 && role !== ROLES.ADMIN) {
      return res.status(403).json({ message: 'The first staff account must be an admin' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const staff = await hospitalUserModel.createUser({
      hospitalId: req.hospital.id,
      hospitalName: req.hospital.name,
      name,
      email,
      passwordHash,
      role,
    });

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'hospital_user.created',
      entityType: 'hospital_user',
      entityId: staff.id,
      details: { email, role },
    });

    return res.status(201).json({ staff });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const userId = parseUserId(req, res);
    if (!userId) {
      return undefined;
    }

    const role = validateRole(req.body.role);
    const existing = await hospitalUserModel.findByIdForHospital(userId, req.hospital.id);
    if (!existing) {
      return res.status(404).json({ message: 'Staff account not found' });
    }

    if (existing.is_platform_admin) return res.status(403).json({ message: 'Platform administrator accounts cannot be modified here' });
    const staff = await hospitalUserModel.updateRole(userId, req.hospital.id, role);
    if (!staff) return res.status(409).json({ message: 'Staff account changed; refresh and retry' });

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'hospital_user.role_updated',
      entityType: 'hospital_user',
      entityId: userId,
      details: { email: existing.email, from: existing.role, to: role },
    });

    return res.status(200).json({ staff });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function deleteUser(req, res, next) {
  try {
    const userId = parseUserId(req, res);
    if (!userId) {
      return undefined;
    }

    if (req.staff && req.staff.id === userId) {
      return res.status(403).json({ message: 'You cannot deactivate your own account' });
    }

    const existing = await hospitalUserModel.findByIdForHospital(userId, req.hospital.id);
    if (!existing) {
      return res.status(404).json({ message: 'Staff account not found' });
    }

    if (existing.is_platform_admin) return res.status(403).json({ message: 'Platform administrator accounts cannot be modified here' });
    const staff = await hospitalUserModel.deactivateUser(userId, req.hospital.id);
    if (!staff) return res.status(409).json({ message: 'Staff account changed; refresh and retry' });

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'hospital_user.deactivated',
      entityType: 'hospital_user',
      entityId: userId,
      details: { email: existing.email, role: existing.role },
    });

    return res.status(200).json({ staff });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

module.exports = { listRoles, listUsers, createUser, updateUserRole, deleteUser };
