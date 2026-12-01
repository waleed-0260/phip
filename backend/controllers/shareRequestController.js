const { randomUUID } = require('crypto');
const shareRequestModel = require('../models/shareRequestModel');
const { ROLES } = require('../constants/roles');
const { normalizeLimit, normalizeOffset } = require('../utils/pagination');
const { recordShareEvent } = require('../utils/shareAudit');
const {
  ValidationError,
  cleanString,
  isUuid,
  parsePositiveInt,
  validateOptionalText,
} = require('../utils/validators');

const REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'revoked'];
const SHARE_STATUSES = ['not_requested', 'pending', 'approved', 'rejected', 'revoked', 'expired'];
const MAX_TEXT_LENGTH = 1000;

function handleKnownError(err, res, next) {
  if (err instanceof ValidationError) {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === '23503') {
    return res.status(400).json({ message: 'Invalid hospital, patient or staff reference' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ message: 'A pending request already exists' });
  }
  return next(err);
}

function parsePatientId(req, res) {
  const patientId = cleanString(req.params.patientId ?? req.body?.patientId);
  if (!isUuid(patientId)) {
    res.status(400).json({ message: 'Invalid patient id' });
    return null;
  }
  return patientId;
}

function parseRequestId(req, res) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ message: 'Invalid share request id' });
    return null;
  }
  return id;
}

function parseStatus(req, res) {
  const status = req.query.status === undefined ? null : cleanString(req.query.status);
  if (status && !REQUEST_STATUSES.includes(status)) {
    res.status(400).json({ message: `status must be one of: ${REQUEST_STATUSES.join(', ')}` });
    return undefined;
  }
  return status;
}

function parseReason(req) {
  return validateOptionalText(req.body.reason, {
    field: 'reason',
    maxLength: MAX_TEXT_LENGTH,
  });
}

function requireStaff(req, res) {
  if (!req.staff?.id) {
    if (req.role === ROLES.ADMIN) {
      return null;
    }
    res.status(400).json({ message: 'A staff account is required for this action' });
    return undefined;
  }
  return req.staff.id;
}

async function requireLinkedPatient(req, res, patientId) {
  const link = await shareRequestModel.findLink(patientId, req.hospital.id);
  if (!link) {
    res.status(403).json({ message: 'Your hospital is not linked to this patient' });
    return false;
  }
  return true;
}

async function createBulk(req, res, next) {
  try {
    console.log('DEBUG createBulk start', req.body);
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }
    if (!(await requireLinkedPatient(req, res, patientId))) {
      return undefined;
    }

    const staffId = requireStaff(req, res);
    if (staffId === undefined) {
      return undefined;
    }

    const reason = parseReason(req);
    console.log('DEBUG before insert', patientId, staffId, reason);
    const batchId = randomUUID();
    const created = await shareRequestModel.createBulk(
      patientId,
      req.hospital.id,
      staffId,
      reason,
      batchId
    );
    const totalOtherHospitals = await shareRequestModel.listOtherHospitals(
      patientId,
      req.hospital.id
    );
    console.log('DEBUG after insert', created.length, totalOtherHospitals.length);

    for (const request of created) {
      await recordShareEvent({
        hospitalId: req.hospital.id,
        action: 'share_request.created',
        requestId: request.id,
        details: {
          batchId,
          patientId,
          ownerHospitalId: request.owner_hospital_id,
        },
      });
    }

    const response = {
      batchId,
      created: created.length,
      skipped: totalOtherHospitals.length - created.length,
      totalOtherHospitals: totalOtherHospitals.length,
    };

    if (totalOtherHospitals.length === 0) {
      response.message = 'No other hospitals are linked to this patient.';
    }

    return res.status(201).json(response);
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function createSingle(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }
    if (!(await requireLinkedPatient(req, res, patientId))) {
      return undefined;
    }

    const staffId = requireStaff(req, res);
    if (staffId === undefined) {
      return undefined;
    }

    const ownerHospitalId = parsePositiveInt(req.body.ownerHospitalId);
    if (!ownerHospitalId || ownerHospitalId === req.hospital.id) {
      return res.status(400).json({ message: 'Invalid owner hospital id' });
    }

    const owner = await shareRequestModel.findLink(patientId, ownerHospitalId);
    if (!owner) {
      return res.status(403).json({ message: 'The owner hospital is not linked to this patient' });
    }

    const pending = await shareRequestModel.findPending(
      patientId,
      req.hospital.id,
      ownerHospitalId
    );
    if (pending) {
      return res.status(409).json({ message: 'A pending request already exists for this hospital' });
    }

    const request = await shareRequestModel.createSingle(
      patientId,
      req.hospital.id,
      ownerHospitalId,
      staffId,
      parseReason(req)
    );
    if (!request) {
      return res.status(409).json({ message: 'A request already exists for this hospital' });
    }

    await recordShareEvent({
      hospitalId: req.hospital.id,
      action: 'share_request.created',
      requestId: request.id,
      details: {
        batchId: request.batch_id,
        patientId,
        ownerHospitalId,
      },
    });

    return res.status(201).json({ message: 'Share request sent', request });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function getShareStatus(req, res, next) {
  try {
    const patientId = parsePatientId(req, res);
    if (!patientId) {
      return undefined;
    }
    if (!(await requireLinkedPatient(req, res, patientId))) {
      return undefined;
    }

    const [hospitals, requests] = await Promise.all([
      shareRequestModel.listOtherHospitals(patientId, req.hospital.id),
      shareRequestModel.listLatestByOwner(patientId, req.hospital.id),
    ]);
    const requestByOwner = new Map(requests.map((request) => [request.owner_hospital_id, request]));
    const now = Date.now();
    const summary = {
      total: hospitals.length,
      shared: 0,
      pending: 0,
      rejected: 0,
      revoked: 0,
      expired: 0,
      not_requested: 0,
    };

    const items = hospitals.map((hospital, index) => {
      const request = requestByOwner.get(hospital.hospital_id);
      let status = 'not_requested';

      if (request) {
        status = request.status;
        if (status === 'approved' && new Date(request.expires_at).getTime() <= now) {
          status = 'expired';
        }
        if (status === 'cancelled') {
          status = 'not_requested';
        }
      }

      if (SHARE_STATUSES.includes(status)) {
        summary[status] += 1;
      }

      return {
        hospitalId: hospital.hospital_id,
        hospitalName: hospital.hospital_name,
        hospitalLabel: `Hospital ${index + 1}`,
        status,
        requestId: request?.id ?? null,
        batchId: request?.batch_id ?? null,
        expiresAt: status === 'approved' ? request.expires_at : null,
        reason: request?.reason ?? null,
      };
    });

    summary.shareCount = summary.shared + 1;
    summary.totalIncludingOwn = summary.total + 1;

    return res.status(200).json({ patientId, summary, hospitals: items });
  } catch (err) {
    next(err);
  }
}

async function listIncoming(req, res, next) {
  try {
    const status = parseStatus(req, res);
    if (status === undefined) {
      return undefined;
    }

    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);
    const [requests, total] = await Promise.all([
      shareRequestModel.listIncoming(req.hospital.id, { status, limit, offset }),
      shareRequestModel.countIncoming(req.hospital.id, status),
    ]);

    return res.status(200).json({
      requests,
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

async function countIncoming(req, res, next) {
  try {
    const status = parseStatus(req, res);
    if (status === undefined) {
      return undefined;
    }

    const total = await shareRequestModel.countIncoming(req.hospital.id, status);
    return res.status(200).json({ total });
  } catch (err) {
    next(err);
  }
}

async function listOutgoing(req, res, next) {
  try {
    const status = parseStatus(req, res);
    if (status === undefined) {
      return undefined;
    }

    const limit = normalizeLimit(req.query.limit);
    const offset = normalizeOffset(req.query.offset);
    const [requests, total] = await Promise.all([
      shareRequestModel.listOutgoing(req.hospital.id, { status, limit, offset }),
      shareRequestModel.countOutgoing(req.hospital.id, status),
    ]);

    return res.status(200).json({
      requests,
      total,
      pagination: { total, limit, offset },
    });
  } catch (err) {
    next(err);
  }
}

function parseResponseId(req, res) {
  const id = parseRequestId(req, res);
  if (!id) {
    return undefined;
  }
  const row = req.body;
  return { id, note: validateOptionalText(row.note, { field: 'note', maxLength: MAX_TEXT_LENGTH }) };
}

async function approve(req, res, next) {
  try {
    const id = parseRequestId(req, res);
    if (!id) {
      return undefined;
    }
    const staffId = requireStaff(req, res);
    if (staffId === undefined) {
      return undefined;
    }

    let expiresInDays = 30;
    if (req.body.expiresInDays !== undefined && req.body.expiresInDays !== null) {
      expiresInDays = parsePositiveInt(req.body.expiresInDays);
      if (!expiresInDays || expiresInDays > 365) {
        return res.status(400).json({ message: 'expiresInDays must be an integer between 1 and 365' });
      }
    }
    const consentNote = validateOptionalText(req.body.consentNote, {
      field: 'consentNote',
      maxLength: MAX_TEXT_LENGTH,
    });

    const request = await shareRequestModel.approve(
      id,
      req.hospital.id,
      staffId,
      expiresInDays,
      consentNote
    );
    if (!request) {
      const existing = await shareRequestModel.findById(id);
      if (!existing || existing.owner_hospital_id !== req.hospital.id) {
        return res.status(404).json({ message: 'Share request not found' });
      }
      return res.status(409).json({ message: 'Only pending requests can be approved' });
    }

    await recordShareEvent({
      hospitalId: req.hospital.id,
      action: 'share_request.approved',
      requestId: id,
      details: {
        patientId: request.patient_id,
        requestingHospitalId: request.requesting_hospital_id,
        expiresAt: request.expires_at,
      },
    });

    return res.status(200).json({ message: 'Share request approved', request });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function reject(req, res, next) {
  try {
    const parsed = parseResponseId(req, res);
    if (!parsed) {
      return undefined;
    }
    const staffId = requireStaff(req, res);
    if (staffId === undefined) {
      return undefined;
    }

    const request = await shareRequestModel.reject(
      parsed.id,
      req.hospital.id,
      staffId,
      parsed.note
    );
    if (!request) {
      const existing = await shareRequestModel.findById(parsed.id);
      if (!existing || existing.owner_hospital_id !== req.hospital.id) {
        return res.status(404).json({ message: 'Share request not found' });
      }
      return res.status(409).json({ message: 'Only pending requests can be rejected' });
    }

    await recordShareEvent({
      hospitalId: req.hospital.id,
      action: 'share_request.rejected',
      requestId: parsed.id,
      details: {
        patientId: request.patient_id,
        requestingHospitalId: request.requesting_hospital_id,
      },
    });

    return res.status(200).json({ message: 'Share request rejected', request });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function revoke(req, res, next) {
  try {
    const id = parseRequestId(req, res);
    if (!id) {
      return undefined;
    }
    const staffId = requireStaff(req, res);
    if (staffId === undefined) {
      return undefined;
    }

    const request = await shareRequestModel.revoke(id, req.hospital.id, staffId);
    if (!request) {
      const existing = await shareRequestModel.findById(id);
      if (!existing || existing.owner_hospital_id !== req.hospital.id) {
        return res.status(404).json({ message: 'Share request not found' });
      }
      return res.status(409).json({ message: 'Only approved requests can be revoked' });
    }

    await recordShareEvent({
      hospitalId: req.hospital.id,
      action: 'share_request.revoked',
      requestId: id,
      details: {
        patientId: request.patient_id,
        requestingHospitalId: request.requesting_hospital_id,
      },
    });

    return res.status(200).json({ message: 'Share request revoked', request });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function cancel(req, res, next) {
  try {
    const id = parseRequestId(req, res);
    if (!id) {
      return undefined;
    }

    const request = await shareRequestModel.cancel(id, req.hospital.id);
    if (!request) {
      const existing = await shareRequestModel.findById(id);
      if (!existing || existing.requesting_hospital_id !== req.hospital.id) {
        return res.status(404).json({ message: 'Share request not found' });
      }
      return res.status(409).json({ message: 'Only pending requests can be cancelled' });
    }

    await recordShareEvent({
      hospitalId: req.hospital.id,
      action: 'share_request.cancelled',
      requestId: id,
      details: {
        patientId: request.patient_id,
        ownerHospitalId: request.owner_hospital_id,
      },
    });

    return res.status(200).json({ message: 'Share request cancelled', request });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

async function cancelBatch(req, res, next) {
  try {
    const batchId = req.params.batchId;
    if (!isUuid(batchId)) {
      return res.status(400).json({ message: 'Invalid batch id' });
    }

    const cancelled = await shareRequestModel.cancelBatch(batchId, req.hospital.id);
    for (const request of cancelled) {
      await recordShareEvent({
        hospitalId: req.hospital.id,
        action: 'share_request.cancelled',
        requestId: request.id,
        details: {
          batchId,
          patientId: request.patient_id,
          ownerHospitalId: request.owner_hospital_id,
        },
      });
    }

    return res.status(200).json({ message: 'Pending requests cancelled', cancelled: cancelled.length });
  } catch (err) {
    return handleKnownError(err, res, next);
  }
}

module.exports = {
  createBulk,
  createSingle,
  getShareStatus,
  listIncoming,
  countIncoming,
  listOutgoing,
  approve,
  reject,
  revoke,
  cancel,
  cancelBatch,
};
