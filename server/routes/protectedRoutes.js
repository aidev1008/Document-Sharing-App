const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');

const router = express.Router();

// Protected route — returns user profile with org info
router.get('/profile', protect, (req, res) => {
  res.json({
    message: '✅ Profile accessed',
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      orgId: req.orgId,
    },
  });
});

// Admin-only endpoint (owner + admin)
router.get('/admin-only', protect, authorize(...ROLES.ADMIN_ROLES), (req, res) => {
  res.json({
    message: '✅ Admin area accessed',
    user: req.user.name,
  });
});

// Verify JWT token
router.get('/verify-token', protect, (req, res) => {
  res.json({
    message: '✅ Token verified successfully',
    userId: req.user._id,
    email: req.user.email,
    orgId: req.orgId,
  });
});

module.exports = router;
