const mongoose = require('mongoose');

const ShareSchema = new mongoose.Schema(
  {
    fileIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Document',
      },
    ],
    sharedWithEmails: {
      type: [String],
      required: [true, 'Please provide at least one email'],
    },
    token: {
      type: String,
      unique: true,
      required: true,
    },
    used: {
      type: Boolean,
      default: false,
    },
    password: {
      type: String, // bcrypt hashed
    },
    maxDownloads: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Share must belong to an organization'],
    },
    // Access control
    requiresAuth: {
      type: Boolean,
      default: false,
    },
    // Analytics fields
    downloadCount: {
      type: Number,
      default: 0,
    },
    accessLog: [
      {
        ip: String,
        fileId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Document',
        },
        documentName: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Index to automatically delete expired shares
ShareSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Index for org-scoped queries
ShareSchema.index({ orgId: 1, createdBy: 1 });

module.exports = mongoose.model('Share', ShareSchema);
