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

function authorize(...roles) {
  const allowed = roles.filter(Boolean);

  return async (req, res, next) => {
    if (req.staff && allowed.includes(req.role)) {
      return next();
    }

    await recordDenial(req, `role:${allowed.join('|')}`);
    return res.status(403).json({
      message: 'Forbidden: insufficient role',
      role: req.role ?? null,
    });
  };
}

module.exports = { requireAdminOrBootstrap, authorize };
