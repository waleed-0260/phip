const REGISTER_FIELDS = [
  'name',
  'city',
  'province',
  'district',
  'ownerName',
  'licenseNumber',
  'password',
  'email',
  'emailVerificationToken',
];

function validateRegister(req, res, next) {
  const missing = REGISTER_FIELDS.filter(
    (field) => !req.body[field] || String(req.body[field]).trim() === ''
  );

  if (missing.length > 0) {
    return res.status(400).json({ message: `Missing required fields: ${missing.join(', ')}` });
  }

  if (String(req.body.password).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long' });
  }

  next();
}

function validateHospitalSendCode(req, res, next) {
  const email = String(req.body.email || '').trim();
  if (!email) {
    return res.status(400).json({ message: 'email is required' });
  }

  next();
}

function validateHospitalVerifyCode(req, res, next) {
  const email = String(req.body.email || '').trim();
  const code = String(req.body.code || '').trim();

  if (!email || !code) {
    return res.status(400).json({ message: 'email and code are required' });
  }

  next();
}

function validateHospitalForgotPassword(req, res, next) {
  const licenseNumber = String(req.body.licenseNumber || '').trim();
  const email = String(req.body.email || '').trim();

  if (!licenseNumber || !email) {
    return res.status(400).json({ message: 'licenseNumber and email are required' });
  }

  next();
}

function validateHospitalResetPassword(req, res, next) {
  const token = String(req.body.token || '').trim();
  const newPassword = req.body.newPassword;
  const confirmPassword = req.body.confirmPassword;

  if (!token || !newPassword || !confirmPassword) {
    return res.status(400).json({
      message: 'token, newPassword and confirmPassword are required',
    });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match' });
  }

  next();
}

function validateLogin(req, res, next) {
  const { licenseNumber, password } = req.body;

  if (!licenseNumber || !password) {
    return res.status(400).json({ message: 'licenseNumber and password are required' });
  }

  next();
}

function validateStaffLogin(req, res, next) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }

  next();
}

function validateAdminLogin(req, res, next) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }

  next();
}

module.exports = {
  validateRegister,
  validateHospitalSendCode,
  validateHospitalVerifyCode,
  validateHospitalForgotPassword,
  validateHospitalResetPassword,
  validateLogin,
  validateStaffLogin,
  validateAdminLogin,
};
