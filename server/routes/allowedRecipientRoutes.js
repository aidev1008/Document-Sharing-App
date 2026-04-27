const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const {
  addAllowedRecipient,
  getAllowedRecipients,
  deleteAllowedRecipient,
} = require('../controllers/allowedRecipientController');

// Only owner/admin can manage allowed recipients
router.post('/allowed-recipients', protect, authorize(...ROLES.ADMIN_ROLES), addAllowedRecipient);
router.get('/allowed-recipients', protect, authorize(...ROLES.ADMIN_ROLES), getAllowedRecipients);
router.delete('/allowed-recipients/:id', protect, authorize(...ROLES.ADMIN_ROLES), deleteAllowedRecipient);

module.exports = router;
