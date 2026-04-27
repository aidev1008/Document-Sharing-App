const express = require('express');
const { register, login, checkUser, guestRegister } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/check-user', checkUser);
router.post('/guest-register', guestRegister);

module.exports = router;
