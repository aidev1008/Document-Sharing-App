const express = require('express');
const { register, login, checkUser, guestRegister, setPassword } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/check-user', checkUser);
router.post('/guest-register', guestRegister);

// Public — but the controller only allows it for accounts with isPasswordSet=false,
// so it cannot be used to take over an existing user's password.
router.post('/set-password', setPassword);

module.exports = router;
