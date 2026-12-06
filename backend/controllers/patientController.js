const pool = require('../config/db');
const { can } = require('../constants/permissions');
const patientModel = require('../models/patientModel');
const patientRecordModel = require('../models/patientRecordModel');
const auditModel = require('../models/auditModel');
const { lockNationalAccess, recordConsent } = require('../models/nationalConsentModel');
const { normalizeNationalId, hashNationalId } = require('../utils/nationalId');
const { normalizeLimit, normalizeOffset } = require('../utils/pagination');
const {
  ValidationError,
  LINK_STATUSES,
  RECORD_STATUSES,
  cleanString,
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
} = require('../utils/validators');

function publicPatient(patient, hospitalId) {
  const base = {
    id: patient.id,
    created_by_hospital_id: patient.created_by_hospital_id,
    phip_id: patient.phip_id,
    full_name: patient.full_name,
    date_of_birth: patient.date_of_birth,
    gender: patient.gender,
    is_shared: Boolean(patient.is_shared ?? patient.isShared),
    source_hospital_id: patient.source_hospital_id ?? patient.sourceHospitalId ?? null,
    source_hospital_name: patient.source_hospital_name ?? patient.sourceHospitalName ?? null,
  };

  if (patient.created_by_hospital_id !== hospitalId) {
    return base;
  }

  return {
    ...base,
    national_id_type: patient.national_id_type,
    father_or_guardian: patient.father_or_guardian,
    blood_group: patient.blood_group,
    phone: patient.phone,
    city: patient.city,
    created_at: patient.created_at,
    updated_at: patient.updated_at,
  };
}

async function recordAudit(req, data) {
  try {
    await auditModel.log({ ...data, actor: auditModel.actorFor(req) });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

function handleKnownError(err, res, next, { uniqueMessage, fkMessage } = {}) {
  if (err instanceof ValidationError) {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === '23505') {
    return res.status(409).json({ message: uniqueMessage || 'Resource already exists' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ message: fkMessage || 'Invalid reference' });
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

async function createOrLinkPatient(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    if (!req.staff || req.body.national_consent !== true) {
      return res.status(400).json({ message: 'A signed-in staff member must confirm national sharing consent' });
    }
    const nationalIdType = normalizeNationalIdType(req.body.national_id_type);
    const normalizedId = normalizeNationalId(nationalIdType, req.body.national_id);
    const nationalIdHash = hashNationalId(nationalIdType, normalizedId);

    const fullName = validateFullName(req.body.full_name);
    const dateOfBirth = validateDateOfBirth(req.body.date_of_birth);
    const gender = validateGender(req.body.gender);
    const fatherOrGuardian = validateOptionalText(req.body.father_or_guardian, {
      field: 'father_or_guardian',
      maxLength: 255,
    });
    const bloodGroup = validateBloodGroup(req.body.blood_group);
    const phone = validatePhone(req.body.phone);
    const city = validateOptionalText(req.body.city, { field: 'city', maxLength: 120 });
    const localMrn = validateLocalMrn(req.body.local_mrn);

    const client = await pool.connect();
    let result;

    try {
      await client.query('BEGIN');
      result = await patientModel.registerOrLink(client, {
        hospitalId,
        nationalIdType,
        nationalIdHash,
        fullName,
        fatherOrGuardian,
        dateOfBirth,
        gender,
        bloodGroup,
        phone,
        city,
        localMrn,
      });
      if (result.link.status === 'revoked') {
        throw Object.assign(new Error('The hospital link is revoked'), { statusCode: 409 });
      }
      await recordConsent(client, {
        patientId: result.patient.id, hospitalId, staffId: req.staff.id,
        status: 'granted', initialOnly: true,
      });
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

    await recordAudit(req, {
      hospitalId,
      action: result.alreadyExisted ? 'patient.linked' : 'patient.registered',
      entityType: 'patient',
      entityId: null,
      details: {
        patientId: result.patient.id,
        phipId: result.patient.phip_id,
        patientName: result.patient.full_name,
      },
    });

    return res.status(result.alreadyExisted ? 200 : 201).json({
      message: result.alreadyExisted ? 'Patient linked' : 'Patient registered',
      patient: publicPatient(result.patient, hospitalId),
      link: result.link,
      already_existed: result.alreadyExisted,
    });
  } catch (err) {
    return handleKnownError(err, res, next, {
      uniqueMessage: 'local_mrn is already in use for this hospital',
    });
  }
}

async function updateNationalConsent(req, res, next) {
  const patientId = parsePatientId(req, res);
  if (!patientId) return;
  const { status } = req.body;
  if (!req.staff || req.body.confirmed !== true ||
      !['granted', 'restricted', 'withdrawn'].includes(status)) {
    return res.status(400).json({ message: 'A signed-in staff member must confirm the consent change' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const linked = await client.query(
      `SELECT 1 FROM hospital_patients
       WHERE patient_id = $1 AND hospital_id = $2 AND status <> 'revoked' FOR SHARE`,
      [patientId, req.hospital.id]
    );
    if (!linked.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Patient not found' });
    }
    const consent = await recordConsent(client, {
      patientId, hospitalId: req.hospital.id, staffId: req.staff.id, status,
    });
    await auditModel.log({
      hospitalId: req.hospital.id, action: `patient.consent_${status}`, entityType: 'patient',
      actor: auditModel.actorFor(req), details: { patientId },
    }, client);
    await client.query('COMMIT');
    return res.json({ consent });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function listPatients(req, res, next) {
  try {
    const hospitalId = req.hospital.id;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    if (status && !LINK_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${LINK_STATUSES.join(', ')}`,
      });
    }

    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);

    const [patients, total] = await Promise.all([
      patientModel.listLinkedPatients(hospitalId, { search, status: status || undefined, limit, offset }),
      patientModel.countLinkedPatients(hospitalId, { search, status: status || undefined }),
    ]);

    await auditModel.log({
      hospitalId, action: 'patient.list_read', entityType: 'patient',
      actor: auditModel.actorFor(req), details: { patientIds: patients.map(({ id }) => id) },
    });
    return res.status(200).json({
      patients,
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

async function getPatient(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const isShared = Boolean(linked.patient.is_shared);
    const canWriteSharedRecords = can(req.role, 'record:write');
    await auditModel.log({
      hospitalId: req.hospital.id, action: 'patient.read', entityType: 'patient',
      actor: auditModel.actorFor(req), details: { patientId },
    });
    const payload = {
      patient: publicPatient(linked.patient, req.hospital.id),
      link: linked.link,
      isShared,
      readOnly: isShared,
      canWriteSharedRecords,
      sourceHospitalId: linked.patient.source_hospital_id,
      sourceHospitalName: linked.patient.source_hospital_name,
      canManageNationalConsent: Boolean(req.staff) && linked.link.hospital_id === req.hospital.id &&
        can(req.role, 'patient:write'),
    };

    if (can(req.role, 'record:read')) {
      payload.counts = await patientModel.getPatientCounts(req.hospital.id, patientId);
    } else {
      payload.counts = { records: 0, prescriptions: 0 };
    }

    return res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
}

async function updatePatient(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getLinkedPatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (linked.patient.created_by_hospital_id !== req.hospital.id) {
      return res.status(403).json({ message: 'Only the hospital that created this patient can edit it' });
    }

    const updates = {};

    if (req.body.full_name !== undefined) {
      updates.full_name = validateFullName(req.body.full_name);
    }
    if (req.body.father_or_guardian !== undefined) {
      updates.father_or_guardian = validateOptionalText(req.body.father_or_guardian, {
        field: 'father_or_guardian',
        maxLength: 255,
      });
    }
    if (req.body.date_of_birth !== undefined) {
      updates.date_of_birth = validateDateOfBirth(req.body.date_of_birth);
    }
    if (req.body.gender !== undefined) {
      updates.gender = validateGender(req.body.gender);
    }
    if (req.body.blood_group !== undefined) {
      updates.blood_group = validateBloodGroup(req.body.blood_group);
    }
    if (req.body.phone !== undefined) {
      updates.phone = validatePhone(req.body.phone);
    }
    if (req.body.city !== undefined) {
      updates.city = validateOptionalText(req.body.city, { field: 'city', maxLength: 120 });
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided to update' });
    }

    const patient = await patientModel.updatePatient(patientId, updates);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'patient.updated',
      entityType: 'patient',
      entityId: null,
      details: { patientId, fields: Object.keys(updates) },
    });

    return res.status(200).json({
      message: 'Patient updated',
      patient: publicPatient(patient, req.hospital.id),
    });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function updatePatientLink(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getLinkedPatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const updates = {};

    if (req.body.local_mrn !== undefined) {
      updates.local_mrn = validateLocalMrn(req.body.local_mrn);
    }

    if (req.body.status !== undefined) {
      const status = cleanString(req.body.status);
      if (!['active', 'discharged'].includes(status)) {
        return res.status(400).json({ message: 'status must be one of: active, discharged' });
      }
      updates.status = status;
    }

    if (req.body.last_visit_at !== undefined) {
      updates.last_visit_at = validateTimestamp(req.body.last_visit_at, 'last_visit_at');
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided to update' });
    }

    const link = await patientModel.updateLink(req.hospital.id, patientId, updates);
    if (!link) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    await recordAudit(req, {
      hospitalId: req.hospital.id,
      action: 'patient.link_updated',
      entityType: 'patient',
      entityId: null,
      details: { patientId, fields: Object.keys(updates) },
    });

    return res.status(200).json({ message: 'Patient link updated', link });
  } catch (err) {
    return handleKnownError(err, res, next, {
      uniqueMessage: 'local_mrn is already in use for this hospital',
    });
  }
}

async function listPatientRecords(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) return res.status(404).json({ message: 'Patient not found' });

    const recordType =
      typeof req.query.record_type === 'string' ? req.query.record_type.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    if (status && !RECORD_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${RECORD_STATUSES.join(', ')}`,
      });
    }

    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);

    const [records, total] = await Promise.all([
      patientRecordModel.listByPatient(req.hospital.id, patientId, {
        recordType: recordType || undefined,
        status: status || undefined,
        limit,
        offset,
      }),
      patientRecordModel.countByPatient(req.hospital.id, patientId, {
        recordType: recordType || undefined,
        status: status || undefined,
      }),
    ]);

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'record.list_read', entityType: 'record',
      entityId: null, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({
      records,
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

async function createPatientRecord(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) return undefined;

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) return res.status(404).json({ message: 'Patient not found' });

    const recordType = cleanString(req.body.record_type);
    if (!recordType || recordType.length > 120) {
      return res.status(400).json({ message: 'record_type must be 1-120 characters' });
    }
    const description = validateOptionalText(req.body.description, {
      field: 'description', maxLength: 10000,
    });
    const status = validateRecordStatus(req.body.status);
    const details = validateDetails(req.body.details);
    const needsSharedLink = linked.link.hospital_id !== req.hospital.id;

    const client = await pool.connect();
    let record;
    try {
      await client.query('BEGIN');
      if (needsSharedLink) {
        const hasAccess = await lockNationalAccess(client, {
          hospitalId: req.hospital.id, ownerHospitalId: linked.link.hospital_id, patientId,
        });
        if (!hasAccess) {
          await client.query('ROLLBACK');
          return res.status(403).json({ message: 'Hospital write access has not been approved' });
        }
        await patientModel.ensureHospitalLink(client, req.hospital.id, patientId, 'treating');
      }

      record = await patientRecordModel.createRecord({
        hospitalId: req.hospital.id, patientId,
        patientName: linked.patient.full_name,
        patientIdentifier: linked.patient.phip_id,
        recordType, description, status, details,
      }, client);

      const event = {
        hospitalId: req.hospital.id,
        action: 'record.created',
        entityType: 'record',
        entityId: record.id,
        actor: auditModel.actorFor(req),
        details: { patientId, sharedConnection: needsSharedLink },
      };
      await auditModel.log(event, client);
      if (needsSharedLink) {
        await auditModel.log({
          ...event,
          hospitalId: linked.link.hospital_id,
          action: 'record.shared_created',
          actor: undefined,
        }, client);
      }
      await client.query('COMMIT');
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch (_) {}
      throw err;
    } finally { client.release(); }

    return res.status(201).json({ record });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function getPatientRecord(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }

    const recordId = parsePositiveInt(req.params.recordId);
    if (!recordId) {
      return res.status(400).json({ message: 'Invalid record id' });
    }

    const linked = await patientModel.getAccessiblePatient(req.hospital.id, patientId);
    if (!linked) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const record = await patientRecordModel.findByIdForPatient(
      req.hospital.id,
      patientId,
      recordId,
    );
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }

    await auditModel.log({
      hospitalId: req.hospital.id, action: 'record.viewed', entityType: 'record',
      entityId: record.id, actor: auditModel.actorFor(req),
    });
    return res.status(200).json({ record });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

module.exports = {
  updateNationalConsent,
  createOrLinkPatient,
  listPatients,
  getPatient,
  updatePatient,
  updatePatientLink,
  listPatientRecords,
  getPatientRecord,
  createPatientRecord,
};
