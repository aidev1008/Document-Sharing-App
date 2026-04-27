const Share = require('../models/Share');
const Document = require('../models/Document');
const ROLES = require('../constants/roles');
const fs = require('fs');
const path = require('path');
const createNotification = require('../utils/createNotification');

// Download file from share (guest) — tracks analytics
exports.guestDownload = async (req, res) => {
  try {
    const { token, fileId } = req.params;

    const share = await Share.findOne({ token }).populate('fileIds');

    if (!share) {
      return res.status(404).json({ message: '❌ Invalid share link' });
    }

    if (share.isActive === false) {
      return res.status(403).json({ message: '❌ Share link is no longer active' });
    }

    if (new Date(share.expiresAt) < new Date()) {
      return res.status(410).json({ message: '❌ Share link has expired', expiredAt: share.expiresAt });
    }

    const maxDownloads = share.maxDownloads || 1;

    // Backward compat: honor legacy `used` flag for old shares
    if (share.used && maxDownloads <= 1) {
      return res.status(403).json({ message: '❌ Share link has already been used' });
    }

    if (share.downloadCount >= maxDownloads) {
      return res.status(403).json({ message: '❌ Download limit reached' });
    }

    const file = share.fileIds.find((f) => f._id.toString() === fileId);
    if (!file) {
      return res.status(404).json({ message: '❌ File not found in share' });
    }

    const filePath = path.join(__dirname, '../uploads', file.filePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: '❌ File not found on server' });
    }

    // Track analytics
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    share.downloadCount += 1;
    share.accessLog.push({ ip: clientIp, fileId: file._id, documentName: file.name, timestamp: new Date() });

    // Mark inactive when download limit is reached
    if (share.downloadCount >= maxDownloads) {
      share.used = true;
      share.isActive = false;
    }
    await share.save();

    // Notify the share creator that their file was downloaded
    createNotification({
      userId: share.createdBy,
      orgId: share.orgId,
      type: 'FILE_DOWNLOADED',
      message: `Your file "${file.name}" was downloaded`,
    });

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.name)}"`);
    res.setHeader('Content-Length', file.fileSize);

    const fileStream = fs.createReadStream(filePath);
    fileStream.on('error', (error) => {
      console.error('File stream error:', error);
      res.status(500).json({ message: '❌ Error downloading file', error: error.message });
    });
    fileStream.pipe(res);
  } catch (error) {
    res.status(500).json({ message: '❌ Download failed', error: error.message });
  }
};

// Bulk download list (MVP — returns download URLs)
exports.guestDownloadBulk = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await Share.findOne({ token }).populate('fileIds');

    if (!share) {
      return res.status(404).json({ message: '❌ Invalid share link' });
    }

    if (share.isActive === false) {
      return res.status(403).json({ message: '❌ Share link is no longer active' });
    }

    if (new Date(share.expiresAt) < new Date()) {
      return res.status(410).json({ message: '❌ Share link has expired' });
    }

    const maxDownloads = share.maxDownloads || 1;

    if (share.used && maxDownloads <= 1) {
      return res.status(403).json({ message: '❌ Share link has already been used' });
    }

    if (share.downloadCount >= maxDownloads) {
      return res.status(403).json({ message: '❌ Download limit reached' });
    }

    res.json({
      message: '✅ Files ready for download',
      data: {
        files: share.fileIds.map((f) => ({
          id: f._id,
          name: f.name,
          size: f.fileSize,
          downloadUrl: `/api/guest-download/${token}/${f._id}`,
        })),
        maxDownloads,
        downloadCount: share.downloadCount,
        remainingDownloads: maxDownloads - share.downloadCount,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to prepare downloads', error: error.message });
  }
};

// Download file for authenticated user — scoped by orgId
exports.downloadFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    // Always filter by orgId to prevent cross-org access
    const document = await Document.findOne({ _id: fileId, orgId: req.orgId });
    if (!document) {
      return res.status(404).json({ message: '❌ Document not found' });
    }

    // Viewers cannot download via the authenticated endpoint
    if (req.user.role === ROLES.VIEWER) {
      return res.status(403).json({ message: 'Access denied: insufficient permissions' });
    }

    // Editors can only download their own files
    if (req.user.role === ROLES.EDITOR &&
        document.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: you can only download your own files' });
    }

    if (document.type !== 'file') {
      return res.status(400).json({ message: '❌ Only files can be downloaded' });
    }

    const filePath = path.join(__dirname, '../uploads', document.filePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: '❌ File not found on server' });
    }

    // Notify the file uploader (if someone else is downloading their file)
    if (document.uploadedBy.toString() !== req.user._id.toString()) {
      createNotification({
        userId: document.uploadedBy,
        orgId: req.orgId,
        type: 'FILE_DOWNLOADED',
        message: `Your file "${document.name}" was downloaded by ${req.user.name}`,
      });
    }

    res.setHeader('Content-Type', document.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(document.name)}"`);
    res.setHeader('Content-Length', document.fileSize);

    const fileStream = fs.createReadStream(filePath);
    fileStream.on('error', (error) => {
      console.error('File stream error:', error);
      res.status(500).json({ message: '❌ Error downloading file', error: error.message });
    });
    fileStream.pipe(res);
  } catch (error) {
    res.status(500).json({ message: '❌ Download failed', error: error.message });
  }
};
