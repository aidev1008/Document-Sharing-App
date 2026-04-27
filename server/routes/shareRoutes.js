const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const {
  createShare,
  getShare,
  getShares,
  deleteShare,
  sendShareEmails,
} = require('../controllers/shareController');

const router = express.Router();

// Create share link — owner, admin, editor
router.post('/share', protect, authorize(...ROLES.WRITE_ROLES), createShare);

// Send share emails — owner, admin, editor (controller checks creator)
router.post('/share/:shareId/send-email', protect, authorize(...ROLES.WRITE_ROLES), sendShareEmails);

// Get share info by token (public endpoint — no auth required)
router.get('/share/:token', getShare);

// Get all shares — all authenticated roles (filtered by role in controller)
router.get('/shares', protect, authorize(...ROLES.ALL_ROLES), getShares);

// Delete share — owner, admin, editor (controller checks ownership for editors)
router.delete('/share/:shareId', protect, authorize(...ROLES.WRITE_ROLES), deleteShare);

module.exports = router;
