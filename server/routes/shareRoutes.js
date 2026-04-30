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

// Phase 5: every authenticated user may share files they own, resend share
// emails, and delete shares they created. Ownership is enforced inside the
// controllers.
router.post('/share', protect, authorize(...ROLES.ALL_ROLES), createShare);

router.post('/share/:shareId/send-email', protect, authorize(...ROLES.ALL_ROLES), sendShareEmails);

// Get share info by token (public endpoint — no auth required)
router.get('/share/:token', getShare);

// Get all shares — controller scopes the result set to the caller's createdBy.
router.get('/shares', protect, authorize(...ROLES.ALL_ROLES), getShares);

router.delete('/share/:shareId', protect, authorize(...ROLES.ALL_ROLES), deleteShare);

module.exports = router;
