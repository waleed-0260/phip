const jwt = require('jsonwebtoken');

function signToken(hospital) {
  return jwt.sign(
    { id: hospital.id, licenseNumber: hospital.license_number },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = { signToken };
