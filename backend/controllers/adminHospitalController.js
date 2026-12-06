const hospitalModel = require('../models/hospitalModel');
const auditModel = require('../models/auditModel');
const {
  HOSPITAL_STATUS,
  HOSPITAL_STATUS_LIST,
  isHospitalStatus,
} = require('../constants/hospitalStatus');
const { cleanString, parsePositiveInt } = require('../utils/validators');

const APPROVE_FROM = [HOSPITAL_STATUS.PENDING, HOSPITAL_STATUS.REJECTED];
const REJECT_FROM = [HOSPITAL_STATUS.PENDING, HOSPITAL_STATUS.APPROVED];
const MAX_REJECTION_REASON = 1000;

function parsePage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function parseLimit(value, fallback = 20, max = 100) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit <= 0) {
    return fallback;
  }
  return Math.min(limit, max);
}

function parseHospitalId(req, res) {
  const hospitalId = parsePositiveInt(req.params.hospitalId);
  if (!hospitalId) {
    res.status(400).json({ message: 'Invalid hospital id' });
    return null;
  }
  return hospitalId;
}

async function recordAudit(req, data) {
  try {
    await auditModel.log({ ...data, actor: auditModel.actorFor(req) });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

async function listHospitals(req, res, next) {
  try {
    const status = cleanString(req.query.status);
    if (status && !isHospitalStatus(status)) {
      return res.status(400).json({
        message: `status must be one of: ${HOSPITAL_STATUS_LIST.join(', ')}`,
      });
    }

    const search = cleanString(req.query.search).slice(0, 255);
    const page = parsePage(req.query.page);
    const limit = parseLimit(req.query.limit);
    const offset = (page - 1) * limit;

    const [hospitals, total] = await Promise.all([
      hospitalModel.listForAdmin({ status: status || undefined, search: search || undefined, limit, offset }),
      hospitalModel.countForAdmin({ status: status || undefined, search: search || undefined }),
    ]);

    return res.status(200).json({
      hospitals,
      pagination: {
        total,
        page,
        limit,
        totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getHospital(req, res, next) {
  try {
    const hospitalId = parseHospitalId(req, res);
    if (!hospitalId) {
      return undefined;
    }

    const hospital = await hospitalModel.findByIdForAdmin(hospitalId);
    if (!hospital) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    return res.status(200).json({ hospital });
  } catch (err) {
    return next(err);
  }
}

async function approveHospital(req, res, next) {
  try {
    const hospitalId = parseHospitalId(req, res);
    if (!hospitalId) {
      return undefined;
    }

    const existing = await hospitalModel.findByIdForAdmin(hospitalId);
    if (!existing) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    if (existing.status === HOSPITAL_STATUS.APPROVED) {
      return res.status(409).json({ message: 'Hospital is already approved' });
    }

    if (!APPROVE_FROM.includes(existing.status)) {
      return res.status(409).json({
        message: `Cannot approve a hospital with status "${existing.status}"`,
      });
    }

    await hospitalModel.setReviewStatus(hospitalId, {
      status: HOSPITAL_STATUS.APPROVED,
      rejectionReason: null,
      reviewedBy: req.staff?.id ?? null,
    });

    await recordAudit(req, {
      hospitalId,
      action: 'hospital.approved',
      entityType: 'hospital',
      entityId: hospitalId,
      details: { previousStatus: existing.status, reviewedBy: req.staff?.id ?? null },
    });

    const hospital = await hospitalModel.findByIdForAdmin(hospitalId);

    return res.status(200).json({ message: 'Hospital approved', hospital });
  } catch (err) {
    return next(err);
  }
}

async function rejectHospital(req, res, next) {
  try {
    const hospitalId = parseHospitalId(req, res);
    if (!hospitalId) {
      return undefined;
    }

    const reason = cleanString(req.body.reason);
    if (!reason) {
      return res.status(400).json({ message: 'reason is required to reject a hospital' });
    }
    if (reason.length > MAX_REJECTION_REASON) {
      return res.status(400).json({
        message: `reason must be at most ${MAX_REJECTION_REASON} characters`,
      });
    }

    const existing = await hospitalModel.findByIdForAdmin(hospitalId);
    if (!existing) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    if (existing.status === HOSPITAL_STATUS.REJECTED) {
      return res.status(409).json({ message: 'Hospital is already rejected' });
    }

    if (!REJECT_FROM.includes(existing.status)) {
      return res.status(409).json({
        message: `Cannot reject a hospital with status "${existing.status}"`,
      });
    }

    await hospitalModel.setReviewStatus(hospitalId, {
      status: HOSPITAL_STATUS.REJECTED,
      rejectionReason: reason,
      reviewedBy: req.staff?.id ?? null,
    });

    await recordAudit(req, {
      hospitalId,
      action: 'hospital.rejected',
      entityType: 'hospital',
      entityId: hospitalId,
      details: {
        previousStatus: existing.status,
        reviewedBy: req.staff?.id ?? null,
        rejectionReason: reason,
      },
    });

    const hospital = await hospitalModel.findByIdForAdmin(hospitalId);

    return res.status(200).json({ message: 'Hospital rejected', hospital });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listHospitals,
  getHospital,
  approveHospital,
  rejectHospital,
};
