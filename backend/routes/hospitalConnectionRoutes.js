const express = require('express');
const router = express.Router({ mergeParams: true });

function retired(req, res) {
  return res.status(410).json({ message: 'PHIP now uses national network participation and patient consent' });
}

router.get('/hospital-share-requests/incoming/count', retired);
router.get('/hospital-share-requests/incoming', retired);
router.get('/hospital-share-requests/outgoing', retired);
router.get('/hospital-connections', retired);
router.post('/hospital-connections/:id/:action', retired);

module.exports = router;
