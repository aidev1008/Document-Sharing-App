const Notification = require('../models/Notification');

// GET /api/notifications — user's notifications, scoped by orgId
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.user._id,
      orgId: req.orgId,
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      message: '✅ Notifications retrieved',
      count: notifications.length,
      data: notifications.map((n) => ({
        _id: n._id,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to load notifications', error: error.message });
  }
};

// PATCH /api/notifications/:id/read — mark single notification as read
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      userId: req.user._id,
      orgId: req.orgId,
    });

    if (!notification) {
      return res.status(404).json({ message: '❌ Notification not found' });
    }

    notification.isRead = true;
    await notification.save();

    res.json({ message: '✅ Notification marked as read' });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to update notification', error: error.message });
  }
};

// PATCH /api/notifications/read-all — mark all as read
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user._id, orgId: req.orgId, isRead: false },
      { $set: { isRead: true } }
    );

    res.json({
      message: '✅ All notifications marked as read',
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to update notifications', error: error.message });
  }
};
