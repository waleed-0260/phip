const bcrypt = require('bcrypt');
const hospitalModel = require('../models/hospitalModel');
const { signToken } = require('../utils/token');

const SALT_ROUNDS = 12;

async function register(req, res, next) {
  try {
    const { name, city, province, district, ownerName, licenseNumber, password } = req.body;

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

    return res.status(201).json({ token: signToken(hospital), hospital });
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

    return res.status(200).json({ token: signToken(hospital), hospital });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({ hospital: req.hospital });
}

module.exports = { register, login, me };
