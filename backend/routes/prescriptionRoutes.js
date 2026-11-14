const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/prescriptions', prescriptionController.listPrescriptions);
router.get('/prescriptions/:prescriptionId', prescriptionController.getPrescription);
router.patch('/prescriptions/:prescriptionId', prescriptionController.updatePrescription);
router.delete('/prescriptions/:prescriptionId', prescriptionController.deletePrescription);

module.exports = router;
