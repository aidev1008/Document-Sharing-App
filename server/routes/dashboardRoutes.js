const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const { getDashboard } = require('../controllers/dashboardController');

const router = express.Router();

// Dashboard — owner only
router.get('/dashboard', protect, authorize(ROLES.OWNER), getDashboard);

module.exports = router;
