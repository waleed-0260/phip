const crypto = require('crypto');
const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { CloudflareKvRateLimitStore } = require('../utils/rateLimitStore');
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

function accountKey(prefix, value) {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized ? `${prefix}:${normalized}` : null;
}

function ipKey(req) {
  return ipKeyGenerator(req.ip);
}

// Reset tokens are 256-bit random values, so key by a hash of the token instead of
// a client IP (which the BFF can no longer forward reliably). This avoids turning
// one attacker's invalid attempts into a global lockout for every user.
function resetTokenKey(req) {
  const token = String(req.query?.token || req.body?.token || '').trim();
  if (!token) {
    return null;
  }
  return `reset:${crypto.createHash('sha256').update(token).digest('hex')}`;
}

const sendCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:send-code'),
  message: { message: 'Too many code requests. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('otp', req.body?.email) || ipKey(req),
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:admin-login'),
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('admin-login', req.body?.email) || ipKey(req),
});

const forgotPasswordAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:forgot-account'),
  message: { message: 'Too many attempts. Please try again later.' },
  keyGenerator: (req) =>
    accountKey('forgot', req.body?.email) ||
    accountKey('forgot-license', req.body?.licenseNumber) ||
    'forgot:unidentified',
});

const forgotPasswordLicenseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:forgot-license'),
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
  store: new CloudflareKvRateLimitStore('rl:reset-password'),
  message: { message: 'Too many attempts. Please try again later.' },
  keyGenerator: (req) => resetTokenKey(req) || 'reset:unidentified',
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:login'),
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('login', req.body?.licenseNumber) || ipKey(req),
});

const staffLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:staff-login'),
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('staff-login', req.body?.email) || ipKey(req),
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:register'),
  message: { message: 'Too many registration attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('register', req.body?.email) || ipKey(req),
});

const verifyCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new CloudflareKvRateLimitStore('rl:verify-code'),
  message: { message: 'Too many verification attempts. Please try again in 15 minutes.' },
  keyGenerator: (req) => accountKey('verify', req.body?.email) || ipKey(req),
});

router.post('/admin/login', adminLoginLimiter, validateAdminLogin, adminLogin);
router.post(
  '/hospital/forgot-password',
  forgotPasswordAccountLimiter,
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
router.post(
  '/hospital/verify-code',
  verifyCodeLimiter,
  validateHospitalVerifyCode,
  verifyHospitalVerificationCode
);
router.post('/register', registerLimiter, validateRegister, register);
router.post('/login', loginLimiter, validateLogin, login);
router.post('/staff/login', staffLoginLimiter, validateStaffLogin, staffLogin);
router.get('/me', protect, me);

module.exports = router;
