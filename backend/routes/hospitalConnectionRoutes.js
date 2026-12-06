const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requirePermission } = require('../middleware/requirePermission');
const connection = require('../controllers/hospitalConnectionController');

const router = express.Router({ mergeParams: true });
router.use(protect, authorizeHospital, requirePermission('share:manage'));
router.get('/hospital-share-requests/incoming/count', connection.countIncoming);
router.get('/hospital-share-requests/incoming', connection.listIncoming);
router.get('/hospital-share-requests/outgoing', connection.listOutgoing);
router.get('/hospital-connections', connection.listConnections);
for (const action of ['approve', 'reject', 'revoke', 'request']) {
  router.post('/hospital-connections/:id/' + action,
    (req, res, next) => { req.params.action = action; return connection.transition(req, res, next); });
}
module.exports = router;
