const auditModel = require('../models/auditModel');
const { can } = require('../constants/permissions');

async function recordDenial(req, permission) {
  try {
    await auditModel.log({
      hospitalId: req.hospital?.id ?? null,
      action: 'access.denied',
      entityType: 'permission',
      entityId: null,
      actor: auditModel.actorFor(req),
      details: {
        permission,
        role: req.role ?? null,
        staffId: req.staff?.id ?? null,
        staffName: req.staff?.name ?? null,
        method: req.method,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

function requirePermission(permission) {
  return async (req, res, next) => {
    if (can(req.role, permission)) {
      return next();
    }

    await recordDenial(req, permission);
    return res.status(403).json({
      message: `Forbidden: ${permission} required`,
      permission,
    });
  };
}

module.exports = { requirePermission, recordDenial };
