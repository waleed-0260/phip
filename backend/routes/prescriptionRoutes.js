const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/prescriptions', requirePermission('prescription:read'), prescriptionController.listPrescriptions);
router.get('/prescriptions/:prescriptionId/shared', requirePermission('prescription:read'), prescriptionController.getSharedPrescription);
router.get('/prescriptions/:prescriptionId', requirePermission('prescription:read'), prescriptionController.getPrescription);
router.patch('/prescriptions/:prescriptionId', requirePermission('prescription:write'), prescriptionController.updatePrescription);
router.delete('/prescriptions/:prescriptionId', requirePermission('prescription:write'), prescriptionController.deletePrescription);

module.exports = router;
