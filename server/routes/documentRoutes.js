const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');
const upload = require('../config/multer');
const {
  uploadFile,
  createFolder,
  getAllDocuments,
  getFolderContents,
  getUserDocuments,
  deleteDocument,
} = require('../controllers/documentController');

const router = express.Router();

// View documents — all authenticated roles
router.get('/documents', protect, authorize(...ROLES.ALL_ROLES), getAllDocuments);

// Get user's own documents — all authenticated roles
router.get('/documents/my-documents', protect, authorize(...ROLES.ALL_ROLES), getUserDocuments);

// Create folder — owner, admin, editor
router.post('/documents/folder', protect, authorize(...ROLES.WRITE_ROLES), createFolder);

// Get folder contents — all authenticated roles
router.get('/documents/folder/:folderId', protect, authorize(...ROLES.ALL_ROLES), getFolderContents);

// Upload file — owner, admin, editor
router.post('/documents/upload', protect, authorize(...ROLES.WRITE_ROLES), upload.single('file'), uploadFile);

// Delete document — owner, admin, editor (editors can only delete own via controller logic)
router.delete('/documents/:documentId', protect, authorize(...ROLES.WRITE_ROLES), deleteDocument);

module.exports = router;
