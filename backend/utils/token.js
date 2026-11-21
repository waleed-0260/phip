const jwt = require('jsonwebtoken');

function signToken(hospital, staff = null) {
  const payload = { id: hospital.id, licenseNumber: hospital.license_number };

  if (staff) {
    payload.staffId = staff.id;
  }

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

module.exports = { signToken };
