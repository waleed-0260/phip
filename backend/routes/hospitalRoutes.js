const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requireRole } = require('../middleware/authorizeRole');
const { ROLES, ROLE_LIST } = require('../constants/roles');
const hospitalController = require('../controllers/hospitalController');

const router = express.Router({ mergeParams: true });

const adminOnly = requireRole(ROLES.ADMIN);
const clinicalOnly = requireRole(ROLES.DOCTOR);
const anyStaff = requireRole(...ROLE_LIST);

router.use(protect, authorizeHospital);

router.get('/dashboard', adminOnly, hospitalController.getDashboard);

router.get('/profile', anyStaff, hospitalController.getProfile);
router.patch('/profile', adminOnly, hospitalController.updateProfile);

router.get('/records', clinicalOnly, hospitalController.listRecords);
router.post('/records', clinicalOnly, hospitalController.createRecord);
router.get('/records/:recordId', clinicalOnly, hospitalController.getRecord);
router.patch('/records/:recordId', clinicalOnly, hospitalController.updateRecord);
router.delete('/records/:recordId', clinicalOnly, hospitalController.deleteRecord);

router.get('/audit', adminOnly, hospitalController.listAudit);

module.exports = router;
