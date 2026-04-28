const express = require('express');
const { guestDownload, guestDownloadBulk, downloadFile } = require('../controllers/downloadController');
const { protect, authorize } = require('../middleware/authMiddleware');
const ROLES = require('../constants/roles');

const router = express.Router();

// Download single file from share (one-time use)
router.get('/guest-download/:token/:fileId', guestDownload);

// Get list of files available for bulk download
router.get('/guest-download-list/:token', guestDownloadBulk);

// Download file for authenticated user — viewers reach the controller too;
// it enforces share-based access for them.
router.get('/download/:fileId', protect, authorize(...ROLES.ALL_ROLES), downloadFile);

module.exports = router;
