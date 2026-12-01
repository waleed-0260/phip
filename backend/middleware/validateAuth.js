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
  validateLogin,
  validateStaffLogin,
  validateAdminLogin,
};
