const auditModel = require('../models/auditModel');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const hospitalModel = require('../models/hospitalModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const passwordResetModel = require('../models/passwordResetModel');
const {
  signToken,
  signEmailVerificationToken,
  verifyEmailVerificationToken,
} = require('../utils/token');
const { validateEmail, validatePassword, validateRole } = require('../utils/validators');
const { requestOtp, verifyOtp } = require('../utils/otpStore');
const { sendOtpEmail, sendPasswordResetEmail } = require('../utils/sendOtpEmail');
const { HOSPITAL_STATUS, HOSPITAL_STATUS_ERROR_CODES } = require('../constants/hospitalStatus');
const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const GENERIC_RESET_MESSAGE =
  'If the license number and email match a registered hospital, a password reset link has been sent.';
const INVALID_RESET_MESSAGE = 'This reset link is invalid or has expired.';

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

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

    const result = await requestOtp(email);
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

    const result = await verifyOtp(email, code);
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

async function forgotHospitalPassword(req, res, next) {
  try {
    const licenseNumber = String(req.body.licenseNumber || '').trim();
    const email = validateEmail(req.body.email);

    if (!licenseNumber) {
      return res.status(400).json({ message: 'licenseNumber and email are required' });
    }

    const hospital = await hospitalModel.findByLicenseAndVerifiedEmail(licenseNumber, email);

    if (hospital) {
      await passwordResetModel.deleteActiveForHospital(hospital.id);

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await passwordResetModel.createToken({
        hospitalId: hospital.id,
        tokenHash,
        expiresAt,
      });

      const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '');
      const resetUrl = `${frontendUrl}/hospital/reset-password?token=${rawToken}`;

      void sendPasswordResetEmail(hospital.email, hospital.name, resetUrl).catch((err) => {
        console.error('Failed to send hospital password reset email:', err.message);
      });
    }

    return res.status(200).json({ message: GENERIC_RESET_MESSAGE });
  } catch (err) {
    return next(err);
  }
}

async function validateHospitalResetToken(req, res, next) {
  try {
    const token = String(req.query.token || '').trim();

    if (!token) {
      return res.status(400).json({ message: INVALID_RESET_MESSAGE });
    }

    const reset = await passwordResetModel.findValidByTokenHash(hashResetToken(token));
    if (!reset) {
      return res.status(400).json({ message: INVALID_RESET_MESSAGE });
    }

    return res.status(200).json({ valid: true });
  } catch (err) {
    return next(err);
  }
}

async function resetHospitalPassword(req, res, next) {
  try {
    const token = String(req.body.token || '').trim();
    const newPassword = req.body.newPassword;
    const confirmPassword = req.body.confirmPassword;

    if (!token) {
      return res.status(400).json({ message: INVALID_RESET_MESSAGE });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    const validatedPassword = validatePassword(newPassword);
    const tokenHash = hashResetToken(token);

    const reset = await passwordResetModel.findValidByTokenHash(tokenHash);
    if (!reset) {
      return res.status(400).json({ message: INVALID_RESET_MESSAGE });
    }

    const sameAsCurrent = await bcrypt.compare(validatedPassword, reset.password_hash);
    if (sameAsCurrent) {
      return res.status(400).json({
        message: 'New password must be different from your current password',
      });
    }

    const passwordHash = await bcrypt.hash(validatedPassword, SALT_ROUNDS);
    const completed = await passwordResetModel.completeReset({ tokenHash, passwordHash });

    if (!completed) {
      return res.status(400).json({ message: INVALID_RESET_MESSAGE });
    }

    return res.status(200).json({
      message: 'Password reset successful. You can now log in.',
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
      email: validatedEmail,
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

async function logSignIn(hospital, staff) {
  try {
    await auditModel.log({
      hospitalId: hospital.id, action: 'auth.signed_in', entityType: 'account',
      actor: auditModel.actorFor({ hospital, staff, role: staff?.role ?? 'admin' }),
    });
  } catch (err) {
    console.error('Failed to write sign-in audit event:', err.message);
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

    await logSignIn(hospital, null);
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

    await logSignIn(hospital, staff);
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

    await logSignIn(hospital, staff);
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
  forgotHospitalPassword,
  validateHospitalResetToken,
  resetHospitalPassword,
};
