const jwt = require('jsonwebtoken');
const hospitalModel = require('../models/hospitalModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const { ROLES } = require('../constants/roles');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const hospital = await hospitalModel.findById(decoded.id);

    if (!hospital) {
      return res.status(401).json({ message: 'Not authorized, hospital not found' });
    }

    req.hospital = hospital;

    if (decoded.staffId) {
      const staff = await hospitalUserModel.findByIdForHospital(decoded.staffId, hospital.id);
      if (!staff) {
        return res.status(401).json({ message: 'Not authorized, staff account inactive or not found' });
      }
      req.staff = staff;
      req.role = staff.role;
    } else {
      req.staff = null;
      req.role = ROLES.ADMIN;
    }

    next();
  } catch (err) {
    return res.status(401).json({ message: 'Not authorized, invalid or expired token' });
  }
}

module.exports = { protect };
