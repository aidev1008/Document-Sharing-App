const mongoose = require('mongoose');

const AllowedRecipientSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Allowed recipient must belong to an organization'],
    },
    type: {
      type: String,
      enum: ['domain', 'email'],
      required: [true, 'Please specify type: domain or email'],
    },
    value: {
      type: String,
      required: [true, 'Please provide a domain or email value'],
      trim: true,
      lowercase: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Prevent duplicate entries per org
AllowedRecipientSchema.index({ orgId: 1, type: 1, value: 1 }, { unique: true });

module.exports = mongoose.model('AllowedRecipient', AllowedRecipientSchema);
