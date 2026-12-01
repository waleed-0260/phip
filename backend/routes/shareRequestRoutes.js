const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const shareRequestController = require('../controllers/shareRequestController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.post('/share-requests/bulk', requirePermission('share:request'), shareRequestController.createBulk);
router.post('/share-requests', requirePermission('share:request'), shareRequestController.createSingle);
router.get('/share-requests/incoming/count', requirePermission('share:manage'), shareRequestController.countIncoming);
router.get('/share-requests/incoming', requirePermission('share:manage'), shareRequestController.listIncoming);
router.get('/share-requests/outgoing', requirePermission('share:request'), shareRequestController.listOutgoing);
router.post('/share-requests/:id/approve', requirePermission('share:manage'), shareRequestController.approve);
router.post('/share-requests/:id/reject', requirePermission('share:manage'), shareRequestController.reject);
router.post('/share-requests/:id/revoke', requirePermission('share:manage'), shareRequestController.revoke);
router.post('/share-requests/:id/cancel', requirePermission('share:request'), shareRequestController.cancel);
router.post('/share-requests/batch/:batchId/cancel', requirePermission('share:request'), shareRequestController.cancelBatch);

router.get('/patients/:patientId/share-status', requirePermission('prescription:read'), shareRequestController.getShareStatus);

module.exports = router;
