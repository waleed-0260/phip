const { ROLES } = require('../constants/roles');
const hospitalUserModel = require('../models/hospitalUserModel');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.role) {
      return res.status(403).json({ message: 'Forbidden: staff role required' });
    }

    if (req.role === ROLES.ADMIN || allowedRoles.includes(req.role)) {
      return next();
    }

    return res.status(403).json({ message: 'Forbidden: insufficient role' });
  };
}

const requireAdmin = requireRole(ROLES.ADMIN);

async function requireAdminOrBootstrap(req, res, next) {
  try {
    if (req.role === ROLES.ADMIN) {
      return next();
    }

    if (!req.staff) {
      const total = await hospitalUserModel.countByHospital(req.hospital.id);
      if (total === 0) {
        return next();
      }
    }

    return res.status(403).json({ message: 'Forbidden: admin role required' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireRole, requireAdmin, requireAdminOrBootstrap };
