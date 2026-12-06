const pool = require('../config/db');
const patientModel = require('../models/patientModel');
const patientRecordModel = require('../models/patientRecordModel');
const prescriptionModel = require('../models/prescriptionModel');
const auditModel = require('../models/auditModel');
const { lockNationalAccess } = require('../models/nationalConsentModel');
const { recordSharedPrescriptionReads } = require('../utils/shareAudit');
const { normalizeLimit, normalizeOffset } = require('../utils/pagination');
const {
  ValidationError,
  cleanString,
  isUuid,
  parsePositiveInt,
  validateOptionalText,
  validatePrescriptionItems,
} = require('../utils/validators');

function shapePrescription(row) {
  const { patient_full_name, ...rest } = row;
  return {
    ...rest,
    patient: {
      id: rest.patient_id,
      phip_id: rest.phip_id,
      full_name: patient_full_name,
    },
  };
}

function minimalPatient(patient) {
  return {
    id: patient.id,
    phip_id: patient.phip_id,
    full_name: patient.full_name,
  };
}

async function recordAudit(req, data) {
  try {
    await auditModel.log({ ...data, actor: auditModel.actorFor(req) });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

function handleKnownError(err, res, next, { fkMessage } = {}) {
  if (err instanceof ValidationError) {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === '23503') {
    return res.status(400).json({ message: fkMessage || 'Invalid reference' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ message: 'Resource already exists' });
  }
  return next(err);
}

function parsePatientId(req, res) {
  if (!isUuid(req.params.patientId)) {
    res.status(400).json({ message: 'Invalid patient id' });
    return null;
  }
  return req.params.patientId;
}

function parsePrescriptionId(req, res) {
  const id = parsePositiveInt(req.params.prescriptionId);
  if (!id) {
    res.status(400).json({ message: 'Invalid prescription id' });
    return null;
  }
  return id;
}

async function createForPatient(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const items = validatePrescriptionItems(req.body.items);
    const doctorName = validateOptionalText(req.body.doctor_name, {
      field: 'doctor_name',
      maxLength: 255,
    });
    const diagnosis =
      req.body.diagnosis === undefined || req.body.diagnosis === null
        ? null
        : cleanString(req.body.diagnosis) || null;
    const notes =
      req.body.notes === undefined || req.body.notes === null
        ? null
        : cleanString(req.body.notes) || null;

    let recordId = null;
    if (
      req.body.record_id !== undefined &&
      req.body.record_id !== null &&
      req.body.record_id !== ''
    ) {
      recordId = parsePositiveInt(req.body.record_id);
      if (!recordId) {
        return res.status(400).json({ message: 'Invalid record id' });
      }

      const record = await patientRecordModel.findByIdForPatient(
        req.hospital.id,
        patientId,
        recordId
      );
      if (!record) {
        return res.status(400).json({
          message: 'record_id must reference a non-deleted record of this hospital and patient',
        });
      }
    }

    const client = await pool.connect();
    let prescriptionId;

    try {
      await client.query('BEGIN');
      if (linked.link.hospital_id !== req.hospital.id) {
        const hasAccess = await lockNationalAccess(client, {
          hospitalId: req.hospital.id, ownerHospitalId: linked.link.hospital_id, patientId,
        });
        if (!hasAccess) {
          await client.query('ROLLBACK');
          return res.status(404).json({ message: 'Patient not found' });
        }
        await patientModel.ensureHospitalLink(client, req.hospital.id, patientId, 'treating');
      }
      const prescription = await prescriptionModel.createPrescription(client, {
        patientId,
        hospitalId: req.hospital.id,
        recordId,
        doctorName,
        diagnosis,
        notes,
      });
      await prescriptionModel.createItems(client, prescription.id, items);
      await client.query('COMMIT');
      prescriptionId = prescription.id;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr.message);
      }
      throw err;
    } finally {
      client.release();
    }

    const prescription = await prescriptionModel.findByIdForHospital(
      prescriptionId,
      req.hospital.id
    );

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'prescription.created',
      entityType: 'prescription',
      entityId: prescriptionId,
      details: { patientId, itemCount: items.length },
    });

    return res.status(201).json({ prescription: shapePrescription(prescription) });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function listForPatient(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);

    const [prescriptions, total] = await Promise.all([
      prescriptionModel.listAccessibleForPatient(patientId, req.hospital.id, { limit, offset }),
      prescriptionModel.countAccessibleForPatient(patientId, req.hospital.id),
    ]);

    const ownerHospitalIds = [
      ...new Set(
        prescriptions
          .filter((prescription) => prescription.is_shared)
          .map((prescription) => prescription.hospital_id)
      ),
    ];
    if (ownerHospitalIds.length > 0) {
      await recordSharedPrescriptionReads({
        patientId,
        readerHospitalId: req.hospital.id,
        ownerHospitalIds,
      });
    }

    const patient = minimalPatient(linked.patient);

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'prescription.list_read', entityType: 'prescription',
      entityId: null, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({
      prescriptions: prescriptions.map((prescription) => ({ ...prescription, patient })),
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

async function listPrescriptions(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);

    const [prescriptions, total] = await Promise.all([
      prescriptionModel.listByHospital(hospitalId, { search, limit, offset }),
      prescriptionModel.countByHospital(hospitalId, { search }),
    ]);

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'prescription.list_read', entityType: 'prescription',
      entityId: null, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({
      prescriptions: prescriptions.map(shapePrescription),
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

async function getPrescription(req, res, next) {
  try {
    const prescriptionId = parsePrescriptionId(req, res);
    if (!prescriptionId) {
      return undefined;
    }

    const prescription = await prescriptionModel.findByIdForHospital(
      prescriptionId,
      req.hospital.id
    );
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'prescription.viewed', entityType: 'prescription',
      entityId: prescription.id, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({ prescription: shapePrescription(prescription) });
  } catch (err) {
    next(err);
  }
}

async function getSharedPrescription(req, res, next) {
  try {
    const prescriptionId = parsePrescriptionId(req, res);
    if (!prescriptionId) {
      return undefined;
    }

    const prescription = await prescriptionModel.findAccessibleById(
      prescriptionId,
      req.hospital.id
    );
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }

    if (prescription.is_shared) {
      await recordSharedPrescriptionReads({
        patientId: prescription.patient_id,
        readerHospitalId: req.hospital.id,
        ownerHospitalIds: [prescription.hospital_id],
      });
    }

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'prescription.viewed', entityType: 'prescription',
      entityId: prescription.id, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({ prescription: shapePrescription(prescription) });
  } catch (err) {
    next(err);
  }
}

async function updatePrescription(req, res, next) {
  try {
    const prescriptionId = parsePrescriptionId(req, res);
    if (!prescriptionId) {
      return undefined;
    }

    const existing = await prescriptionModel.findByIdForHospital(
      prescriptionId,
      req.hospital.id
    );
    if (!existing) {
      return res.status(404).json({ message: 'Prescription not found' });
    }

    const updates = {};

    if (req.body.doctor_name !== undefined) {
      updates.doctor_name = validateOptionalText(req.body.doctor_name, {
        field: 'doctor_name',
        maxLength: 255,
      });
    }
    if (req.body.diagnosis !== undefined) {
      updates.diagnosis =
        req.body.diagnosis === null ? null : cleanString(req.body.diagnosis) || null;
    }
    if (req.body.notes !== undefined) {
      updates.notes = req.body.notes === null ? null : cleanString(req.body.notes) || null;
    }

    const replaceItems = req.body.items !== undefined;
    const items = replaceItems ? validatePrescriptionItems(req.body.items) : null;

    if (Object.keys(updates).length === 0 && !replaceItems) {
      return res.status(400).json({ message: 'No valid fields provided to update' });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      if (Object.keys(updates).length > 0) {
        const updated = await prescriptionModel.updatePrescription(
          client,
          prescriptionId,
          req.hospital.id,
          updates
        );
        if (!updated) {
          await client.query('ROLLBACK');
          return res.status(404).json({ message: 'Prescription not found' });
        }
      }

      if (replaceItems) {
        await prescriptionModel.replaceItems(client, prescriptionId, items);
      }

      await client.query('COMMIT');
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr.message);
      }
      throw err;
    } finally {
      client.release();
    }

    const prescription = await prescriptionModel.findByIdForHospital(
      prescriptionId,
      req.hospital.id
    );

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'prescription.updated',
      entityType: 'prescription',
      entityId: prescriptionId,
      details: { fields: Object.keys(updates), itemsReplaced: replaceItems },
    });

    return res.status(200).json({ prescription: shapePrescription(prescription) });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function deletePrescription(req, res, next) {
  try {
    const prescriptionId = parsePrescriptionId(req, res);
    if (!prescriptionId) {
      return undefined;
    }

    const prescription = await prescriptionModel.softDelete(
      prescriptionId,
      req.hospital.id
    );
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'prescription.deleted',
      entityType: 'prescription',
      entityId: prescriptionId,
      details: { patientId: prescription.patient_id },
    });

    return res.status(200).json({ message: 'Prescription deleted', prescription });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createForPatient,
  listForPatient,
  listPrescriptions,
  getPrescription,
  getSharedPrescription,
  updatePrescription,
  deletePrescription,
};
