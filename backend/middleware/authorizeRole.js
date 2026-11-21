const hospitalUserModel = require('../models/hospitalUserModel');
const { can } = require('../constants/permissions');
const { recordDenial } = require('./requirePermission');

async function requireAdminOrBootstrap(req, res, next) {
  try {
    if (can(req.role, 'roles:manage')) {
      return next();
    }

    if (!req.staff) {
      const total = await hospitalUserModel.countByHospital(req.hospital.id);
      if (total === 0) {
        return next();
      }
    }

    await recordDenial(req, 'roles:manage');
    return res.status(403).json({ message: 'Forbidden: roles:manage required' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAdminOrBootstrap };
