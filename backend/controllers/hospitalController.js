const hospitalModel = require('../models/hospitalModel');
const recordModel = require('../models/recordModel');
const patientModel = require('../models/patientModel');
const prescriptionModel = require('../models/prescriptionModel');
const auditModel = require('../models/auditModel');
const { can } = require('../constants/permissions');

const RECORD_STATUSES = ['active', 'pending', 'archived'];

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeLimit(value, fallback = 50, max = 100) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit <= 0) {
    return fallback;
  }
  return Math.min(limit, max);
}

function normalizeOffset(value) {
  const offset = Number(value);
  if (!Number.isInteger(offset) || offset < 0) {
    return 0;
  }
  return offset;
}

async function recordAudit(data) {
  try {
    await auditModel.log(data);
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

async function getDashboard(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    const canReadRecords = can(req.role, 'record:read');
    const canReadAudit = can(req.role, 'audit:read');

    const [
      recordStats,
      totalPatients,
      networkPatients,
      totalPrescriptions,
      recentRecords,
      recentPatients,
      recentActivity,
    ] = await Promise.all([
      recordModel.getStats(hospitalId),
      patientModel.countLinkedPatients(hospitalId, { includeShared: false }),
      patientModel.countNetworkPatients(hospitalId),
      prescriptionModel.countByHospital(hospitalId),
      canReadRecords
        ? recordModel.listByHospital(hospitalId, { limit: 5 })
        : Promise.resolve([]),
      patientModel.listLinkedPatients(hospitalId, {
        limit: 5,
        orderBy: 'created',
        includeShared: false,
      }),
      canReadAudit ? auditModel.listByHospital(hospitalId, { limit: 5 }) : Promise.resolve([]),
    ]);

    return res.status(200).json({
      hospital: req.hospital,
      stats: {
        ...recordStats,
        total_patients: totalPatients,
        ...networkPatients,
        total_prescriptions: totalPrescriptions,
      },
      recentRecords,
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
}

async function getProfile(req, res) {
  return res.status(200).json({ hospital: req.hospital });
}

async function updateProfile(req, res, next) {
  try {
    const allowedFields = ['name', 'city', 'province', 'district', 'ownerName'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] === undefined) {
        continue;
      }

      const value = cleanString(req.body[field]);
      if (!value) {
        return res.status(400).json({ message: `${field} cannot be empty` });
      }

      updates[field] = value;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: `Provide at least one field to update: ${allowedFields.join(', ')}`,
      });
    }

    const hospital = await hospitalModel.updateHospital(req.hospital.id, updates);
    if (!hospital) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    await recordAudit({
      hospitalId: hospital.id,
      action: 'profile.updated',
      entityType: 'hospital',
      entityId: hospital.id,
      details: { fields: Object.keys(updates) },
    });

    return res.status(200).json({ hospital });
  } catch (err) {
    next(err);
  }
}

async function listRecords(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    const { status, limit, offset } = req.query;

    if (status && !RECORD_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${RECORD_STATUSES.join(', ')}`,
      });
    }

    const safeLimit = normalizeLimit(limit);
    const safeOffset = normalizeOffset(offset);

    const [records, total] = await Promise.all([
      recordModel.listByHospital(hospitalId, { status, limit: safeLimit, offset: safeOffset }),
      recordModel.countByHospital(hospitalId, { status }),
    ]);

    return res.status(200).json({
      records,
      pagination: {
        total,
        limit: safeLimit,
        offset: safeOffset,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getRecord(req, res, next) {
  try {
    const recordId = parseId(req.params.recordId);
    if (!recordId) {
      return res.status(400).json({ message: 'Invalid record id' });
    }

    const record = await recordModel.findByIdForHospital(recordId, req.hospital.id);
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }

    return res.status(200).json({ record });
  } catch (err) {
    next(err);
  }
}

async function createRecord(req, res, next) {
  try {
    const patientName = cleanString(req.body.patientName);
    const recordType = cleanString(req.body.recordType);
    const patientIdentifier = cleanString(req.body.patientIdentifier);
    const description = cleanString(req.body.description);
    const status = req.body.status === undefined ? 'active' : cleanString(req.body.status);

    if (!patientName || !recordType) {
      return res.status(400).json({ message: 'patientName and recordType are required' });
    }

    if (!RECORD_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${RECORD_STATUSES.join(', ')}`,
      });
    }

    const record = await recordModel.createRecord({
      hospitalId: req.hospital.id,
      patientName,
      patientIdentifier: patientIdentifier || null,
      recordType,
      description: description || null,
      status,
    });

    await recordAudit({
      hospitalId: req.hospital.id,
      action: 'record.created',
      entityType: 'record',
      entityId: record.id,
      details: { patientName, recordType, status },
    });

    return res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
}

async function updateRecord(req, res, next) {
  try {
    const recordId = parseId(req.params.recordId);
    if (!recordId) {
      return res.status(400).json({ message: 'Invalid record id' });
    }

    const updates = {};
    const textFields = ['patientName', 'patientIdentifier', 'recordType', 'description'];

    for (const field of textFields) {
      if (req.body[field] === undefined) {
        continue;
      }

      const value = cleanString(req.body[field]);
      if (!value && field !== 'description' && field !== 'patientIdentifier') {
        return res.status(400).json({ message: `${field} cannot be empty` });
      }

      updates[field] = value || null;
    }

    if (req.body.status !== undefined) {
      const status = cleanString(req.body.status);
      if (!RECORD_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `status must be one of: ${RECORD_STATUSES.join(', ')}`,
        });
      }
      updates.status = status;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided to update' });
    }

    const record = await recordModel.updateRecord(recordId, req.hospital.id, updates);
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }

    await recordAudit({
      hospitalId: req.hospital.id,
      action: 'record.updated',
      entityType: 'record',
      entityId: record.id,
      details: { fields: Object.keys(updates) },
    });

    return res.status(200).json({ record });
  } catch (err) {
    next(err);
  }
}

async function deleteRecord(req, res, next) {
  try {
    const recordId = parseId(req.params.recordId);
    if (!recordId) {
      return res.status(400).json({ message: 'Invalid record id' });
    }

    const record = await recordModel.deleteRecord(recordId, req.hospital.id);
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }

    await recordAudit({
      hospitalId: req.hospital.id,
      action: 'record.deleted',
      entityType: 'record',
      entityId: record.id,
      details: { patientName: record.patient_name, recordType: record.record_type },
    });

    return res.status(200).json({ message: 'Record deleted', record });
  } catch (err) {
    next(err);
  }
}

async function listAudit(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    const { limit, offset } = req.query;

    const safeLimit = normalizeLimit(limit);
    const safeOffset = normalizeOffset(offset);

    const [logs, total] = await Promise.all([
      auditModel.listByHospital(hospitalId, { limit: safeLimit, offset: safeOffset }),
      auditModel.countByHospital(hospitalId),
    ]);

    return res.status(200).json({
      logs,
      pagination: {
        total,
        limit: safeLimit,
        offset: safeOffset,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getProfile,
  updateProfile,
  listRecords,
  getRecord,
  createRecord,
  updateRecord,
  deleteRecord,
  listAudit,
};
