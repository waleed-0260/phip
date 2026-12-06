const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const hospitalController = require('../controllers/hospitalController');
const { listHospitalActivity } = require('../controllers/auditController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/dashboard', requirePermission('dashboard:view'), hospitalController.getDashboard);

router.get('/profile', requirePermission('hospital:manage'), hospitalController.getProfile);
router.patch('/profile', requirePermission('hospital:manage'), hospitalController.updateProfile);

router.get('/records', requirePermission('record:read'), hospitalController.listRecords);
router.post('/records', requirePermission('record:write'), hospitalController.createRecord);
router.get('/records/:recordId', requirePermission('record:read'), hospitalController.getRecord);
router.patch('/records/:recordId', requirePermission('record:write'), hospitalController.updateRecord);
router.delete('/records/:recordId', requirePermission('record:write'), hospitalController.deleteRecord);

router.get('/audit', listHospitalActivity);

module.exports = router;
