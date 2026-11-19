const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const patientController = require('../controllers/patientController');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.post('/patients', patientController.createOrLinkPatient);
router.get('/patients', patientController.listPatients);
router.get('/patients/:patientId', patientController.getPatient);
router.patch('/patients/:patientId', patientController.updatePatient);
router.patch('/patients/:patientId/link', patientController.updatePatientLink);

router.get('/patients/:patientId/records', patientController.listPatientRecords);
router.get('/patients/:patientId/records/:recordId', patientController.getPatientRecord);
router.post('/patients/:patientId/records', patientController.createPatientRecord);

router.get('/patients/:patientId/prescriptions', prescriptionController.listForPatient);
router.post('/patients/:patientId/prescriptions', prescriptionController.createForPatient);

module.exports = router;
