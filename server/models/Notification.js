const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification must belong to a user'],
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Notification must belong to an organization'],
    },
    type: {
      type: String,
      enum: ['FILE_DOWNLOADED', 'USER_JOINED', 'SHARE_CREATED'],
      required: [true, 'Notification type is required'],
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Index for fast user-scoped queries, sorted by newest first
NotificationSchema.index({ userId: 1, orgId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
