const bcrypt = require('bcrypt');
const hospitalModel = require('../models/hospitalModel');
const hospitalUserModel = require('../models/hospitalUserModel');
const { signToken } = require('../utils/token');
const {validateEmail, validateRole} = require('../utils/validators');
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

    // Remove password hash before sending response
    delete staff.password_hash;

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

module.exports = { register, login, staffLogin, me };
