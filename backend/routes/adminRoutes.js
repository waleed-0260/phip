const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorizeRole');
const adminHospitalController = require('../controllers/adminHospitalController');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/hospitals', adminHospitalController.listHospitals);
router.get('/hospitals/:hospitalId', adminHospitalController.getHospital);
router.patch('/hospitals/:hospitalId/approve', adminHospitalController.approveHospital);
router.patch('/hospitals/:hospitalId/reject', adminHospitalController.rejectHospital);

module.exports = router;
