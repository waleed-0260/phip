const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const {
  requireAdmin,
  requireAdminOrBootstrap,
} = require('../middleware/authorizeRole');
const hospitalUserController = require('../controllers/hospitalUserController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/roles', requireAdmin, hospitalUserController.listRoles);
router.get('/users', requireAdmin, hospitalUserController.listUsers);
router.post('/users', requireAdminOrBootstrap, hospitalUserController.createUser);
router.patch('/users/:userId/role', requireAdmin, hospitalUserController.updateUserRole);
router.delete('/users/:userId', requireAdmin, hospitalUserController.deleteUser);

module.exports = router;
