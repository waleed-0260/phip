const auditModel = require('../models/auditModel');

const ALLOWED_EVENT_ACTIONS = new Set([
  'patient.viewed',
  'record.viewed',
  'prescription.viewed',
  'access.denied',
]);

async function createEvent(req, res, next) {
  const action = typeof req.body.action === 'string' ? req.body.action.trim() : '';
  if (!ALLOWED_EVENT_ACTIONS.has(action)) {
    return res.status(400).json({ message: 'Unsupported audit action' });
  }

  const entityType = typeof req.body.entityType === 'string' ? req.body.entityType.trim() : '';
  if (!entityType) {
    return res.status(400).json({ message: 'entityType is required' });
  }

  const rawEntityId = req.body.entityId;
  const entityId = Number(rawEntityId);
  const safeEntityId =
    rawEntityId !== undefined && rawEntityId !== null && rawEntityId !== '' &&
    Number.isInteger(entityId) && entityId > 0
      ? entityId
      : null;

  const details =
    req.body.details && typeof req.body.details === 'object' && !Array.isArray(req.body.details)
      ? req.body.details
      : {};

  try {
    await auditModel.log({
      hospitalId: req.hospital.id,
      action,
      entityType,
      entityId: safeEntityId,
      details: {
        ...details,
        actorId: req.staff?.id ?? null,
        actorName: req.staff?.name ?? null,
        role: req.role ?? null,
        timestamp: new Date().toISOString(),
      },
    });

    return res.status(201).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createEvent };
