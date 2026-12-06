const express = require('express');
const router = express.Router({ mergeParams: true });

function retired(req, res) {
  return res.status(410).json({ message: 'PHIP now uses national network participation and patient consent' });
}

router.post('/share-requests/bulk', retired);
router.post('/share-requests', retired);
router.get('/share-requests/incoming/count', retired);
router.get('/share-requests/incoming', retired);
router.get('/share-requests/outgoing', retired);
router.post('/share-requests/:id/approve', retired);
router.post('/share-requests/:id/reject', retired);
router.post('/share-requests/:id/revoke', retired);
router.post('/share-requests/:id/cancel', retired);
router.post('/share-requests/batch/:batchId/cancel', retired);
router.get('/patients/:patientId/share-status', retired);

module.exports = router;
