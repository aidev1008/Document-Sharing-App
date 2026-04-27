const express = require('express');
const { guestAccess, verifyPassword, verifyToken } = require('../controllers/guestController');

const router = express.Router();

// Guest access - get shared files by token (public endpoint)
router.get('/guest-access/:token', guestAccess);

// Verify password for password-protected shares (public endpoint)
router.post('/guest-access/:token/verify-password', verifyPassword);

// Verify token validity (public endpoint)
router.get('/verify-token/:token', verifyToken);

module.exports = router;
