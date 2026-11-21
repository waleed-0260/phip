const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const auditController = require('../controllers/auditController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.post('/audit/events', auditController.createEvent);

module.exports = router;
