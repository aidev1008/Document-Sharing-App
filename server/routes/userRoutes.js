const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const { createUser } = require('../controllers/userController');

const router = express.Router();

// Admin-only — open public signup is intentionally disabled in this product.
router.post('/users/create', protect, authorize(ROLES.ADMIN), createUser);

module.exports = router;
