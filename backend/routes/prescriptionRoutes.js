const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requireRole } = require('../middleware/authorizeRole');
const { ROLES } = require('../constants/roles');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital, requireRole(ROLES.DOCTOR));

router.get('/prescriptions', prescriptionController.listPrescriptions);
router.get('/prescriptions/:prescriptionId', prescriptionController.getPrescription);
router.patch('/prescriptions/:prescriptionId', prescriptionController.updatePrescription);
router.delete('/prescriptions/:prescriptionId', prescriptionController.deletePrescription);

module.exports = router;
