const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const patientController = require('../controllers/patientController');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.post('/patients', requirePermission('patient:write'), patientController.createOrLinkPatient);
router.get('/patients', requirePermission('patient:read'), patientController.listPatients);
router.get('/patients/:patientId', requirePermission('patient:read'), patientController.getPatient);
router.patch('/patients/:patientId', requirePermission('patient:write'), patientController.updatePatient);
router.patch('/patients/:patientId/link', requirePermission('patient:write'), patientController.updatePatientLink);

router.get('/patients/:patientId/records', requirePermission('record:read'), patientController.listPatientRecords);
router.get('/patients/:patientId/records/:recordId', requirePermission('record:read'), patientController.getPatientRecord);
router.post('/patients/:patientId/records', requirePermission('record:write'), patientController.createPatientRecord);

router.get('/patients/:patientId/prescriptions', requirePermission('prescription:read'), prescriptionController.listForPatient);
router.post('/patients/:patientId/prescriptions', requirePermission('prescription:write'), prescriptionController.createForPatient);

module.exports = router;
