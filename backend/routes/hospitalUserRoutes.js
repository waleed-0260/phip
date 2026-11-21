const express = require('express');
const { protect } = require('../middleware/auth');
const { authorizeHospital } = require('../middleware/authorizeHospital');
const { requireAdminOrBootstrap } = require('../middleware/authorizeRole');
const { requirePermission } = require('../middleware/requirePermission');
const hospitalUserController = require('../controllers/hospitalUserController');

const router = express.Router({ mergeParams: true });

router.use(protect, authorizeHospital);

router.get('/roles', requirePermission('roles:manage'), hospitalUserController.listRoles);
router.get('/users', requirePermission('roles:manage'), hospitalUserController.listUsers);
router.post('/users', requireAdminOrBootstrap, hospitalUserController.createUser);
router.patch('/users/:userId/role', requirePermission('roles:manage'), hospitalUserController.updateUserRole);
router.delete('/users/:userId', requirePermission('roles:manage'), hospitalUserController.deleteUser);

module.exports = router;
