const jwt = require('jsonwebtoken');
const hospitalModel = require('../models/hospitalModel');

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
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Not authorized, invalid or expired token' });
  }
}

module.exports = { protect };
