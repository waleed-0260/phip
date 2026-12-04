const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const {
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
} = require('../controllers/authController');
const {
  validateRegister,
  validateHospitalSendCode,
  validateHospitalVerifyCode,
  validateHospitalForgotPassword,
  validateHospitalResetPassword,
  validateLogin,
  validateStaffLogin,
  validateAdminLogin,
} = require('../middleware/validateAuth');
const { protect } = require('../middleware/auth');

const router = express.Router();

const sendCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many code requests. Please try again in 15 minutes.' },
    keyGenerator: (req) => ipKeyGenerator(req.ip),

});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

const forgotPasswordIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

const forgotPasswordLicenseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
  keyGenerator: (req) => {
    const licenseNumber = String(req.body?.licenseNumber || '').trim().toLowerCase();
    return licenseNumber ? `license:${licenseNumber}` : ipKeyGenerator(req.ip);
  },
});

const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

router.post('/admin/login', adminLoginLimiter, validateAdminLogin, adminLogin);
router.post(
  '/hospital/forgot-password',
  forgotPasswordIpLimiter,
  forgotPasswordLicenseLimiter,
  validateHospitalForgotPassword,
  forgotHospitalPassword
);
router.get(
  '/hospital/reset-password/validate',
  resetPasswordLimiter,
  validateHospitalResetToken
);
router.post(
  '/hospital/reset-password',
  resetPasswordLimiter,
  validateHospitalResetPassword,
  resetHospitalPassword
);
router.post('/hospital/send-code', sendCodeLimiter, validateHospitalSendCode, sendHospitalVerificationCode);
router.post('/hospital/verify-code', validateHospitalVerifyCode, verifyHospitalVerificationCode);
router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/staff/login', validateStaffLogin, staffLogin);
router.get('/me', protect, me);

module.exports = router;
