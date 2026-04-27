const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const {
  createInvite,
  acceptInvite,
  getInvitations,
  getMembers,
  revokeInvite,
} = require('../controllers/inviteController');

const router = express.Router();

// Send invitation (owner only)
router.post('/invitations', protect, authorize(ROLES.OWNER), createInvite);

// List invitations for org (owner/admin can view)
router.get('/invitations', protect, authorize(...ROLES.ADMIN_ROLES), getInvitations);

// List all org members (owner/admin can view)
router.get('/members', protect, authorize(...ROLES.ADMIN_ROLES), getMembers);

// Revoke invitation (owner only)
router.delete('/invitations/:inviteId', protect, authorize(ROLES.OWNER), revokeInvite);

// Accept invitation (public — no auth required)
router.post('/invitations/accept/:token', acceptInvite);

module.exports = router;
