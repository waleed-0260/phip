const auditModel = require('../models/auditModel');
const { can, PERMISSIONS } = require('../constants/permissions');
const { recordDenial } = require('../middleware/requirePermission');

async function createEvent(req, res, next) {
  const permission = req.body.details?.permission;
  if (req.body.action !== 'access.denied' || !PERMISSIONS.includes(permission) || can(req.role, permission)) {
    return res.status(400).json({ message: 'Unsupported audit event' });
  }

  try {
    await recordDenial(req, permission);
    return res.status(201).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

async function listHospitalActivity(req, res, next) {
  try {
    const hospitalWide = can(req.role, 'audit:read');
    if (!hospitalWide && !req.staff) return res.sendStatus(403);

    return res.json(await auditModel.listActivity({
      hospitalId: req.hospital.id,
      staffId: hospitalWide ? undefined : req.staff.id,
      limit: req.query.limit,
      offset: req.query.offset,
    }));
  } catch (err) {
    return next(err);
  }
}

async function listPlatformActivity(req, res, next) {
  try {
    return res.json(await auditModel.listActivity({
      limit: req.query.limit,
      offset: req.query.offset,
    }));
  } catch (err) {
    return next(err);
  }
}

module.exports = { createEvent, listHospitalActivity, listPlatformActivity };
