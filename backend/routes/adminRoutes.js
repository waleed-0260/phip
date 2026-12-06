const express = require('express');
const { protect } = require('../middleware/auth');
const { requirePlatformAdmin } = require('../middleware/authorizeRole');
const adminHospitalController = require('../controllers/adminHospitalController');

const { listPlatformActivity } = require('../controllers/auditController');

const router = express.Router();

router.use(protect, requirePlatformAdmin);

router.get('/audit', listPlatformActivity);

router.get('/hospitals', adminHospitalController.listHospitals);
router.get('/hospitals/:hospitalId', adminHospitalController.getHospital);
router.patch('/hospitals/:hospitalId/approve', adminHospitalController.approveHospital);
router.patch('/hospitals/:hospitalId/reject', adminHospitalController.rejectHospital);

module.exports = router;
