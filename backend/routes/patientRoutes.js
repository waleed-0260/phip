const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requireRole } = require('../middleware/authorizeRole');
const { ROLES, ROLE_LIST } = require('../constants/roles');
const patientController = require('../controllers/patientController');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

const adminOnly = requireRole(ROLES.ADMIN);
const clinicalOnly = requireRole(ROLES.DOCTOR);
const patientRegistration = requireRole(ROLES.DATA_ENTRY);
const anyStaff = requireRole(...ROLE_LIST);

router.use(protect, authorizeHospital);

router.post('/patients', patientRegistration, patientController.createOrLinkPatient);
router.get('/patients', anyStaff, patientController.listPatients);
router.get('/patients/:patientId', anyStaff, patientController.getPatient);
router.patch('/patients/:patientId', adminOnly, patientController.updatePatient);
router.patch('/patients/:patientId/link', patientRegistration, patientController.updatePatientLink);

router.get('/patients/:patientId/records', clinicalOnly, patientController.listPatientRecords);
router.get('/patients/:patientId/records/:recordId', clinicalOnly, patientController.getPatientRecord);
router.post('/patients/:patientId/records', clinicalOnly, patientController.createPatientRecord);

router.get('/patients/:patientId/prescriptions', clinicalOnly, prescriptionController.listForPatient);
router.post('/patients/:patientId/prescriptions', clinicalOnly, prescriptionController.createForPatient);

module.exports = router;
