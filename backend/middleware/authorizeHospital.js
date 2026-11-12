function authorizeHospital(req, res, next) {
  const hospitalId = Number(req.params.hospitalId);

  if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
    return res.status(400).json({ message: 'Invalid hospital id' });
  }

  if (req.hospital.id !== hospitalId) {
    return res.status(403).json({ message: 'Not authorized to access this hospital' });
  }

  next();
}

module.exports = { authorizeHospital };
