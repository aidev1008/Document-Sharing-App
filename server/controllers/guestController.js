const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Share = require('../models/Share');
const User = require('../models/User');
const { expandToFiles } = require('../utils/folderAccess');

// Helper: check if a share is still accessible
function getShareStatus(share) {
  const now = new Date();
  const maxDownloads = share.maxDownloads || 1;

  if (share.isActive === false) return { valid: false, reason: 'inactive' };
  if (new Date(share.expiresAt) < now) return { valid: false, reason: 'expired' };
  // Backward compat: honor legacy `used` flag for old shares without maxDownloads
  if (share.used && maxDownloads <= 1) return { valid: false, reason: 'used' };
  if (share.downloadCount >= maxDownloads) return { valid: false, reason: 'download_limit' };

  return { valid: true };
}

// Helper: build file list response payload.
// Flattens any shared folders to their descendant files via $graphLookup so
// the recipient sees a downloadable list. Folders themselves are not exposed
// here (they have no filePath and can't be downloaded by ID).
async function buildFileListResponse(share) {
  const expirationTime = new Date(share.expiresAt);
  const maxDownloads = share.maxDownloads || 1;

  const fileDocs = await expandToFiles(share.fileIds.map((f) => f._id));

  return {
    shareToken: share.token,
    sharedBy: share.createdBy ? share.createdBy.name : 'Unknown',
    files: fileDocs.map((file) => ({
      id: file._id,
      name: file.name,
      type: file.type,
      size: file.fileSize,
      mimeType: file.mimeType,
    })),
    expiresAt: share.expiresAt,
    remainingTime: Math.floor((expirationTime - new Date()) / 1000 / 60),
    maxDownloads,
    downloadCount: share.downloadCount,
    remainingDownloads: maxDownloads - share.downloadCount,
  };
}

// Helper: extract user from JWT if present (does NOT reject — returns null)
async function extractUser(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    return user || null;
  } catch {
    return null;
  }
}

// Get guest-accessible files by share token
exports.guestAccess = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await Share.findOne({ token })
      .populate('fileIds', 'name type fileSize mimeType filePath')
      .populate('createdBy', 'name email');

    if (!share) {
      return res.status(404).json({
        message: '❌ Invalid share link',
        error: 'Share not found',
      });
    }

    const status = getShareStatus(share);
    if (!status.valid) {
      if (status.reason === 'expired') {
        return res.status(410).json({
          message: '❌ Share link has expired',
          expiredAt: share.expiresAt,
        });
      }
      return res.status(403).json({
        message: '❌ Share link has already been used',
        usedAt: share.updatedAt,
      });
    }

    // ── Restricted share: requires authentication ──
    // Treat any share with a non-empty recipient list as auth-required, even
    // if the stored requiresAuth flag is false. This protects shares created
    // before the requiresAuth bug fix and enforces the security rule
    // "user.email ∈ sharedWithEmails" unconditionally.
    const hasRecipients = Array.isArray(share.sharedWithEmails) && share.sharedWithEmails.length > 0;
    if (share.requiresAuth || hasRecipients) {
      const user = await extractUser(req);

      // Not logged in → tell frontend to prompt for login/register
      if (!user) {
        return res.json({
          message: '🔐 Authentication required',
          requiresAuth: true,
          shareToken: share.token,
          allowedEmails: share.sharedWithEmails,
        });
      }

      // Logged in → validate email is in the allowed list
      const isAllowed = share.sharedWithEmails.some(
        (e) => e.toLowerCase() === user.email.toLowerCase()
      );
      if (!isAllowed) {
        return res.status(403).json({
          message: '❌ Your email is not authorized to access this share',
          notAllowed: true,
        });
      }

      // Authenticated + authorized → fall through to return files
    }

    // If share is password-protected, require verification first
    if (share.password) {
      return res.json({
        message: '🔒 Password required',
        requiresPassword: true,
        shareToken: share.token,
        expiresAt: share.expiresAt,
      });
    }

    res.json({
      message: '✅ Share access granted',
      requiresPassword: false,
      data: await buildFileListResponse(share),
    });
  } catch (error) {
    res.status(500).json({
      message: '❌ Failed to access share',
      error: error.message,
    });
  }
};

// Verify password and return file list
exports.verifyPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ message: '❌ Password is required' });
    }

    const share = await Share.findOne({ token })
      .populate('fileIds', 'name type fileSize mimeType filePath')
      .populate('createdBy', 'name email');

    if (!share) {
      return res.status(404).json({ message: '❌ Invalid share link' });
    }

    const status = getShareStatus(share);
    if (!status.valid) {
      if (status.reason === 'expired') {
        return res.status(410).json({ message: '❌ Share link has expired' });
      }
      return res.status(403).json({ message: '❌ Share link has already been used' });
    }

    if (!share.password) {
      // No password set — just return files (shouldn't normally reach here)
      return res.json({
        message: '✅ Share access granted',
        data: await buildFileListResponse(share),
      });
    }

    const isMatch = await bcrypt.compare(password, share.password);
    if (!isMatch) {
      return res.status(401).json({ message: '❌ Incorrect password' });
    }

    res.json({
      message: '✅ Password verified — access granted',
      data: await buildFileListResponse(share),
    });
  } catch (error) {
    res.status(500).json({
      message: '❌ Password verification failed',
      error: error.message,
    });
  }
};

// Verify token validity (check expiration and status)
exports.verifyToken = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await Share.findOne({ token });

    if (!share) {
      return res.status(404).json({
        message: '❌ Invalid token',
        valid: false,
      });
    }

    const status = getShareStatus(share);
    const isExpired = new Date(share.expiresAt) < new Date();
    const maxDownloads = share.maxDownloads || 1;

    res.json({
      message: status.valid ? '✅ Token is valid' : '❌ Token is invalid',
      data: {
        token: share.token,
        valid: status.valid,
        expired: isExpired,
        used: share.used,
        isActive: share.isActive !== false,
        downloadCount: share.downloadCount,
        maxDownloads,
        remainingDownloads: Math.max(0, maxDownloads - share.downloadCount),
        passwordProtected: !!share.password,
        requiresAuth: !!share.requiresAuth,
        expiresAt: share.expiresAt,
        fileCount: share.fileIds.length,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: '❌ Failed to verify token',
      error: error.message,
    });
  }
};
