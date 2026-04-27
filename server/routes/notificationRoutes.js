const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
} = require('../controllers/notificationController');

// All routes require authentication
router.get('/notifications', protect, getNotifications);
router.patch('/notifications/read-all', protect, markAllAsRead);
router.patch('/notifications/:id/read', protect, markAsRead);

module.exports = router;
