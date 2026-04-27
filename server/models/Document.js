const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a document name'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['file', 'folder'],
      required: [true, 'Please specify if this is a file or folder'],
    },
    path: {
      type: String,
      default: '/',
    },
    parentFolder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Document must belong to an organization'],
    },
    fileSize: {
      type: Number, // in bytes
      default: 0,
    },
    mimeType: {
      type: String,
      default: null,
    },
    filePath: {
      type: String, // Path to file on disk
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Index for org-scoped queries
DocumentSchema.index({ orgId: 1, parentFolder: 1 });
DocumentSchema.index({ orgId: 1, uploadedBy: 1 });

module.exports = mongoose.model('Document', DocumentSchema);
