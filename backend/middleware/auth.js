const jwt = require('jsonwebtoken');
const hospitalModel = require('../models/hospitalModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const { ROLES } = require('../constants/roles');
const { HOSPITAL_STATUS, HOSPITAL_STATUS_ERROR_CODES } = require('../constants/hospitalStatus');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const hospital = await hospitalModel.findById(decoded.id);

    if (!hospital) {
      return res.status(401).json({ message: 'Not authorized, hospital not found' });
    }

    if (hospital.password_changed_at) {
      const changedAt = Math.floor(new Date(hospital.password_changed_at).getTime() / 1000);
      if (Number.isFinite(changedAt) && decoded.iat && decoded.iat < changedAt) {
        return res.status(401).json({
          message: 'Session expired after a password change. Please log in again.',
        });
      }
    }

    if (hospital.status !== HOSPITAL_STATUS.APPROVED) {
      if (hospital.status === HOSPITAL_STATUS.REJECTED) {
        return res.status(403).json({
          code: HOSPITAL_STATUS_ERROR_CODES[HOSPITAL_STATUS.REJECTED],
          message: 'Hospital access has been revoked.',
          rejectionReason: hospital.rejection_reason || null,
        });
      }

      return res.status(403).json({
        code: HOSPITAL_STATUS_ERROR_CODES[HOSPITAL_STATUS.PENDING],
        message: 'Hospital registration is awaiting admin approval.',
      });
    }

    req.hospital = hospital;

    if (decoded.staffId) {
      const staff = await hospitalUserModel.findByIdForHospital(decoded.staffId, hospital.id);
      if (!staff) {
        return res.status(401).json({ message: 'Not authorized, staff account inactive or not found' });
      }
      if (!Number.isInteger(decoded.sessionVersion) || decoded.sessionVersion !== staff.session_version) {
        return res.status(401).json({ message: 'Session expired. Please log in again.' });
      }
      delete staff.session_version;
      req.staff = staff;
      req.role = staff.role;
    } else {
      req.staff = null;
      req.role = ROLES.ADMIN;
    }

    next();
  } catch (err) {
    console.error('AUTH FAIL:', err.message);
    return res.status(401).json({ message: 'Not authorized, invalid or expired token' });
  }
}

module.exports = { protect };
