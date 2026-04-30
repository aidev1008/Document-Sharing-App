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
  getSharedDocuments,
  deleteDocument,
} = require('../controllers/documentController');

const router = express.Router();

// View documents — all authenticated roles
router.get('/documents', protect, authorize(...ROLES.ALL_ROLES), getAllDocuments);

// Get user's own documents — all authenticated roles
router.get('/documents/my-documents', protect, authorize(...ROLES.ALL_ROLES), getUserDocuments);

// Phase 1: canonical "My Files" alias. Reuses the existing handler so both
// URLs return the same payload while the frontend migrates over.
router.get('/documents/my', protect, authorize(...ROLES.ALL_ROLES), getUserDocuments);

// Phase 2: "Shared With Me" — documents whose active share lists the caller's email.
router.get('/documents/shared', protect, authorize(...ROLES.ALL_ROLES), getSharedDocuments);

// Phase 5: every authenticated user may create folders, upload, and delete
// their own files. Ownership is enforced inside the controllers.
router.post('/documents/folder', protect, authorize(...ROLES.ALL_ROLES), createFolder);

// Get folder contents — all authenticated roles
router.get('/documents/folder/:folderId', protect, authorize(...ROLES.ALL_ROLES), getFolderContents);

router.post('/documents/upload', protect, authorize(...ROLES.ALL_ROLES), upload.single('file'), uploadFile);

router.delete('/documents/:documentId', protect, authorize(...ROLES.ALL_ROLES), deleteDocument);

module.exports = router;
