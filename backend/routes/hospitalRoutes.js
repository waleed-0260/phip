const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const hospitalController = require('../controllers/hospitalController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/dashboard', hospitalController.getDashboard);

router.get('/profile', hospitalController.getProfile);
router.patch('/profile', hospitalController.updateProfile);

router.get('/records', hospitalController.listRecords);
router.post('/records', hospitalController.createRecord);
router.get('/records/:recordId', hospitalController.getRecord);
router.patch('/records/:recordId', hospitalController.updateRecord);
router.delete('/records/:recordId', hospitalController.deleteRecord);

router.get('/audit', hospitalController.listAudit);

module.exports = router;
