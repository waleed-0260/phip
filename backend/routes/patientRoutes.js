const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const patientController = require('../controllers/patientController');
const sharedRecordController = require('../controllers/sharedRecordController');
const prescriptionController = require('../controllers/prescriptionController');

const router = express.Router({ mergeParams: true });

const patientCreateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many patient submissions. Please try again shortly.' },
  keyGenerator: (req) =>
    req.hospital ? `patient-create:${req.hospital.id}` : ipKeyGenerator(req.ip),
});

router.use(protect, authorizeHospital);

router.post(
  '/patients',
  patientCreateLimiter,
  requirePermission('patient:write'),
  patientController.createOrLinkPatient
);
const patientReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `patient-read:${req.hospital.id}:${req.staff?.id ?? 'admin'}`,
});

router.get('/patients', requirePermission('patient:read'), patientReadLimiter, patientController.listPatients);
router.get('/patients/:patientId', requirePermission('patient:read'), patientController.getPatient);
router.patch('/patients/:patientId', requirePermission('patient:write'), patientController.updatePatient);
router.patch('/patients/:patientId/national-consent', requirePermission('patient:write'), patientController.updateNationalConsent);
router.patch('/patients/:patientId/link', requirePermission('patient:write'), patientController.updatePatientLink);

router.get('/patients/:patientId/records', requirePermission('record:read'), patientController.listPatientRecords);
router.get('/patients/:patientId/records/:recordId', requirePermission('record:read'), patientController.getPatientRecord);
router.patch('/patients/:patientId/records/:recordId', requirePermission('record:write'), sharedRecordController.update);
router.get('/patients/:patientId/records/:recordId/versions', requirePermission('record:read'), sharedRecordController.versions);
router.post('/patients/:patientId/records', requirePermission('record:write'), patientController.createPatientRecord);

router.get('/patients/:patientId/prescriptions', requirePermission('prescription:read'), prescriptionController.listForPatient);
router.post('/patients/:patientId/prescriptions', requirePermission('prescription:write'), prescriptionController.createForPatient);

module.exports = router;
