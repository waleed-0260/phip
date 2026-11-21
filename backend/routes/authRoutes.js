const express = require('express');
const { register, login, staffLogin, me } = require('../controllers/authController');
const { validateRegister, validateLogin, validateStaffLogin } = require('../middleware/validateAuth');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/staff/login', validateStaffLogin, staffLogin);
router.get('/me', protect, me);

module.exports = router;
