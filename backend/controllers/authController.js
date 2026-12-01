const bcrypt = require('bcrypt');
const hospitalModel = require('../models/hospitalModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const {
  signToken,
  signEmailVerificationToken,
  verifyEmailVerificationToken,
} = require('../utils/token');
const { validateEmail, validateRole } = require('../utils/validators');
const { requestOtp, verifyOtp } = require('../utils/otpStore');
const { sendOtpEmail } = require('../utils/sendOtpEmail');
const { HOSPITAL_STATUS, HOSPITAL_STATUS_ERROR_CODES } = require('../constants/hospitalStatus');
const SALT_ROUNDS = 12;

function blockedHospitalResponse(hospital) {
  if (hospital.status === HOSPITAL_STATUS.REJECTED) {
    return {
      status: 403,
      body: {
        code: HOSPITAL_STATUS_ERROR_CODES[HOSPITAL_STATUS.REJECTED],
        message:
          'Your hospital registration was rejected. Please contact the platform administrator.',
        rejectionReason: hospital.rejection_reason || null,
      },
    };
  }

  if (hospital.status !== HOSPITAL_STATUS.APPROVED) {
    return {
      status: 403,
      body: {
        code: HOSPITAL_STATUS_ERROR_CODES[HOSPITAL_STATUS.PENDING],
        message: 'Your hospital registration is awaiting admin approval.',
      },
    };
  }

  return null;
}

async function sendHospitalVerificationCode(req, res, next) {
  try {
    const email = validateEmail(req.body.email);
    const existingUser = await hospitalUserModel.findByEmail(email);

    if (existingUser) {
      return res.status(409).json({ message: 'This email is already registered' });
    }

    const result = requestOtp(email);
    if (!result.ok) {
      return res.status(429).json({
        message: 'Please wait before requesting another code',
        retryAfterSeconds: result.retryAfterSeconds,
      });
    }

    await sendOtpEmail(email, result.code);

    return res.status(200).json({
      message: 'Verification code sent',
      expiresInSeconds: result.expiresInSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyHospitalVerificationCode(req, res, next) {
  try {
    const email = validateEmail(req.body.email);
    const code = String(req.body.code || '').trim();

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: 'Verification code must be 6 digits' });
    }

    const result = verifyOtp(email, code);
    if (result.status === 'expired') {
      return res.status(400).json({ message: 'Verification code expired. Request a new code.' });
    }
    if (result.status === 'too_many') {
      return res.status(429).json({ message: 'Too many attempts. Request a new code.' });
    }
    if (result.status !== 'ok') {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    return res.status(200).json({
      message: 'Email verified',
      emailVerificationToken: signEmailVerificationToken(email),
      expiresInSeconds: 15 * 60,
    });
  } catch (err) {
    return next(err);
  }
}

async function register(req, res, next) {
  try {
    const {
      name,
      city,
      province,
      district,
      ownerName,
      licenseNumber,
      password,
      email,
      emailVerificationToken,
    } = req.body;

    const validatedEmail = validateEmail(email);
    if (!verifyEmailVerificationToken(emailVerificationToken, validatedEmail)) {
      return res.status(401).json({ message: 'Email verification is required or has expired' });
    }

    const existingEmail = await hospitalUserModel.findByEmail(validatedEmail);
    if (existingEmail) {
      return res.status(409).json({ message: 'This email is already registered' });
    }

    const existing = await hospitalModel.findByLicenseNumber(licenseNumber);
    if (existing) {
      return res.status(409).json({ message: 'A hospital with this license number already exists' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const hospital = await hospitalModel.createHospital({
      name,
      city,
      province,
      district,
      ownerName,
      licenseNumber,
      passwordHash,
    });

    return res.status(201).json({
      message:
        'Registration received. Your hospital account is awaiting admin approval before you can log in.',
      hospital,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'A hospital with this license number already exists' });
    }
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { licenseNumber, password } = req.body;

    const hospital = await hospitalModel.findByLicenseNumber(licenseNumber, true);
    if (!hospital) {
      return res.status(401).json({ message: 'Invalid license number or password' });
    }

    const isMatch = await bcrypt.compare(password, hospital.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid license number or password' });
    }

    delete hospital.password_hash;

    const blocked = blockedHospitalResponse(hospital);
    if (blocked) {
      return res.status(blocked.status).json(blocked.body);
    }

    return res.status(200).json({ token: signToken(hospital), hospital });
  } catch (err) {
    next(err);
  }
}

async function staffLogin(req, res, next) {
  try {
    const { role, hospital_name, email, password } = req.body;

    // Validate required fields
    if (!role || !hospital_name || !email || !password) {
      return res.status(400).json({
        message: 'Role, hospital name, email and password are required',
      });
    }

    const validatedRole = validateRole(role);
    const validatedEmail = validateEmail(email);
    const validatedHospitalName = hospital_name.trim();

    // Find staff using all three identification fields
    const staff = await hospitalUserModel.findByLogin({
      email: validatedEmail,
      hospitalName: validatedHospitalName,
      role: validatedRole,
    });

    if (!staff) {
      return res.status(401).json({
        message: 'Invalid login credentials',
      });
    }

    // Validate password
    const isMatch = await bcrypt.compare(password, staff.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        message: 'Invalid login credentials',
      });
    }

    // Get hospital information
    const hospital = await hospitalModel.findById(staff.hospital_id);

    if (!hospital) {
      return res.status(401).json({
        message: 'Invalid login credentials',
      });
    }

    const blocked = blockedHospitalResponse(hospital);
    if (blocked) {
      return res.status(blocked.status).json(blocked.body);
    }

    // Remove password hash before sending response
    delete staff.password_hash;

    return res.status(200).json({
      message: 'Login successful',
      token: signToken(hospital, staff),
      hospital,
      staff,
      role: staff.role,
    });

  } catch (err) {
    return next(err);
  }
}

async function adminLogin(req, res, next) {
  try {
    const email = validateEmail(req.body.email);
    const password = String(req.body.password || '');
    const invalidMessage = 'Invalid email or password';

    const staff = await hospitalUserModel.findAdminByEmail(email);
    if (!staff) {
      return res.status(401).json({ message: invalidMessage });
    }

    const isMatch = await bcrypt.compare(password, staff.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: invalidMessage });
    }

    const hospital = await hospitalModel.findById(staff.hospital_id);
    if (!hospital) {
      return res.status(401).json({ message: invalidMessage });
    }

    const blocked = blockedHospitalResponse(hospital);
    if (blocked) {
      return res.status(blocked.status).json(blocked.body);
    }

    delete staff.password_hash;

    return res.status(200).json({
      message: 'Login successful',
      token: signToken(hospital, staff),
      hospital,
      staff,
      role: staff.role,
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({
    hospital: req.hospital,
    staff: req.staff || null,
    role: req.role || null,
  });
}

module.exports = {
  register,
  login,
  staffLogin,
  adminLogin,
  me,
  sendHospitalVerificationCode,
  verifyHospitalVerificationCode,
};
