const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const Share = require('../models/Share');
const Document = require('../models/Document');
const AllowedRecipient = require('../models/AllowedRecipient');
const { sendShareEmail } = require('../config/mail');
const createNotification = require('../utils/createNotification');
const { expandToFiles } = require('../utils/folderAccess');

// Create share link — scoped by orgId
exports.createShare = async (req, res) => {
  try {
    const { fileIds, sharedWithEmails, password, maxDownloads, expiresInHours } = req.body;

    if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({ message: '❌ Please provide at least one file ID' });
    }

    if (!sharedWithEmails || !Array.isArray(sharedWithEmails) || sharedWithEmails.length === 0) {
      return res.status(400).json({ message: '❌ Please provide at least one email address' });
    }

    // All documents must belong to this org
    const documents = await Document.find({ _id: { $in: fileIds }, orgId: req.orgId });
    if (documents.length !== fileIds.length) {
      return res.status(404).json({ message: '❌ One or more files not found in your organization' });
    }

    // Phase 4: ownership-based access control. Every user may only share files they own.
    const allOwned = documents.every(
      (doc) => doc.uploadedBy.toString() === req.user._id.toString()
    );
    if (!allOwned) {
      return res.status(403).json({ message: 'Access denied: you can only share your own files' });
    }

    const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
    const invalidEmails = sharedWithEmails.filter((email) => !emailRegex.test(email));
    if (invalidEmails.length > 0) {
      return res.status(400).json({ message: '❌ Invalid email address(es)', invalidEmails });
    }

    // Reject self-shares — the caller already owns these files; sharing with
    // themselves would create a confusing duplicate in their Shared With Me tab.
    const selfEmail = req.user.email.toLowerCase();
    const includesSelf = sharedWithEmails.some(
      (email) => String(email).trim().toLowerCase() === selfEmail
    );
    if (includesSelf) {
      return res.status(400).json({ message: 'You cannot share a file with yourself.' });
    }

    // ── Domain / Email restriction check ──
    const allowedEntries = await AllowedRecipient.find({ orgId: req.orgId });

    // If restrictions are configured, validate every recipient
    if (allowedEntries.length > 0) {
      const allowedEmails = new Set(
        allowedEntries.filter((e) => e.type === 'email').map((e) => e.value)
      );
      const allowedDomains = new Set(
        allowedEntries.filter((e) => e.type === 'domain').map((e) => e.value)
      );

      const blockedEmails = sharedWithEmails.filter((email) => {
        const normalized = email.trim().toLowerCase();
        if (allowedEmails.has(normalized)) return false;
        const domain = normalized.split('@')[1];
        if (allowedDomains.has(domain)) return false;
        return true; // not allowed
      });

      if (blockedEmails.length > 0) {
        const blockedDomains = [...new Set(blockedEmails.map((e) => e.split('@')[1]))];
        return res.status(403).json({
          message: `❌ Email domain not allowed: ${blockedDomains.join(', ')}`,
          blockedEmails,
        });
      }
    }

    const token = uuidv4();
    const hours = expiresInHours && expiresInHours > 0 ? expiresInHours : 24;
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);

    // Hash password if provided
    let hashedPassword;
    if (password) {
      hashedPassword = await bcrypt.hash(password, 10);
    }

    const share = await Share.create({
      fileIds,
      sharedWithEmails,
      token,
      used: false,
      createdBy: req.user._id,
      orgId: req.orgId,
      expiresAt,
      ...(hashedPassword && { password: hashedPassword }),
      maxDownloads: maxDownloads && maxDownloads > 0 ? maxDownloads : 1,
      // Recipient-restricted shares MUST require auth — otherwise we cannot
      // verify the visitor's email matches sharedWithEmails. Anonymous public
      // shares are not supported in this product.
      requiresAuth: true,
    });

    await share.populate('fileIds', 'name');

    // Notify the share creator
    createNotification({
      userId: req.user._id,
      orgId: req.orgId,
      type: 'SHARE_CREATED',
      message: `You created a share link for ${fileIds.length} file(s)`,
    });

    const shareLink = `${process.env.CLIENT_URL || 'http://localhost:3000'}/guest-access/${share.token}`;

    // Auto-send emails to recipients as part of share creation
    const emailResults = await Promise.all(
      share.sharedWithEmails.map((email) =>
        sendShareEmail(
          email,
          shareLink,
          share.fileIds.map((f) => f.name),
          share.expiresAt,
          { senderName: req.user.name, maxDownloads: share.maxDownloads }
        )
      )
    );
    const emailsSent = emailResults.filter((r) => r.sent).length;
    const emailsFailed = emailResults.filter((r) => !r.sent).length;

    res.status(201).json({
      message: '✅ Share link created successfully',
      data: {
        shareId: share._id,
        token: share.token,
        shareLink,
        files: share.fileIds.map((f) => f.name),
        sharedWithEmails: share.sharedWithEmails,
        expiresAt: share.expiresAt,
        used: share.used,
        maxDownloads: share.maxDownloads,
        passwordProtected: !!share.password,
        emailsSent,
        emailsFailed,
        emailDetails: emailsFailed > 0
          ? `${emailsSent} email(s) sent, ${emailsFailed} failed`
          : `All ${emailsSent} email(s) sent successfully`,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to create share', error: error.message });
  }
};

// Send share emails — scoped by orgId
exports.sendShareEmails = async (req, res) => {
  try {
    const { shareId } = req.params;

    const share = await Share.findOne({ _id: shareId, orgId: req.orgId })
      .populate('fileIds', 'name')
      .populate('createdBy', 'name');

    if (!share) {
      return res.status(404).json({ message: '❌ Share not found' });
    }

    // Phase 4: only the share creator may resend its emails.
    if (share.createdBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: you can only send emails for your own shares' });
    }

    // Determine recipients: use body emails if provided, else fall back to share's stored emails
    let recipients = share.sharedWithEmails;

    if (req.body.emails && Array.isArray(req.body.emails) && req.body.emails.length > 0) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const invalidEmails = req.body.emails.filter(e => !emailRegex.test(e));
      if (invalidEmails.length > 0) {
        return res.status(400).json({
          message: '❌ Invalid email format',
          invalidEmails,
        });
      }
      recipients = req.body.emails.map(e => e.trim().toLowerCase());
    }

    const shareLink = `${process.env.CLIENT_URL || 'http://localhost:3000'}/guest-access/${share.token}`;

    const emailResults = await Promise.all(
      recipients.map((email) =>
        sendShareEmail(
          email,
          shareLink,
          share.fileIds.map((f) => f.name),
          share.expiresAt,
          { senderName: share.createdBy.name, maxDownloads: share.maxDownloads }
        )
      )
    );

    const successfulEmails = emailResults.filter((r) => r.sent).length;
    const failedEmails = emailResults.filter((r) => !r.sent).length;

    res.json({
      message: '✅ Share emails sent',
      data: {
        shareId: share._id,
        emailsSent: successfulEmails,
        emailsFailed: failedEmails,
        totalEmails: recipients.length,
        details: failedEmails > 0
          ? `${successfulEmails} email(s) sent successfully, ${failedEmails} failed`
          : `All ${successfulEmails} email(s) sent successfully`,
        recipients,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to send share emails', error: error.message });
  }
};

// Get share info by token (public endpoint — no org scoping needed)
exports.getShare = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await Share.findOne({ token })
      .populate('fileIds', 'name type fileSize mimeType')
      .populate('createdBy', 'name email');

    if (!share) {
      return res.status(404).json({ message: '❌ Share not found' });
    }

    if (new Date(share.expiresAt) < new Date()) {
      return res.status(410).json({ message: '❌ Share link has expired', expiredAt: share.expiresAt });
    }

    // Backward compat: check both legacy `used` flag and new `isActive`/`maxDownloads`
    const isExhausted = share.isActive === false || share.used || share.downloadCount >= (share.maxDownloads || 1);
    if (isExhausted) {
      return res.status(403).json({ message: '❌ Share link has already been used' });
    }

    // Guest view: flatten any shared folders into their descendant files so
    // the recipient sees a downloadable list. Folders themselves cannot be
    // downloaded via the guest link, so we don't expose them here.
    const fileDocs = await expandToFiles(share.fileIds.map((f) => f._id));
    const files = fileDocs.map((f) => ({
      _id: f._id,
      name: f.name,
      type: f.type,
      fileSize: f.fileSize,
      mimeType: f.mimeType,
    }));

    res.json({
      message: '✅ Share found',
      data: {
        shareId: share._id,
        files,
        sharedWithEmails: share.sharedWithEmails,
        sharedBy: share.createdBy ? share.createdBy.name : 'Unknown',
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
        maxDownloads: share.maxDownloads || 1,
        downloadCount: share.downloadCount,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to retrieve share', error: error.message });
  }
};

// Get all shares — scoped to the caller's own shares.
// Phase 5: admins no longer see other users' shares; every user sees only theirs.
exports.getShares = async (req, res) => {
  try {
    const query = { orgId: req.orgId, createdBy: req.user._id };

    const shares = await Share.find(query)
      .populate('fileIds', 'name type')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      message: '✅ Shares retrieved',
      count: shares.length,
      data: shares.map((share) => ({
        _id: share._id,
        files: share.fileIds.map((f) => f.name),
        sharedWithEmails: share.sharedWithEmails,
        sharedBy: share.createdBy.name,
        token: share.token,
        used: share.used,
        isActive: share.isActive !== false,
        downloadCount: share.downloadCount,
        maxDownloads: share.maxDownloads || 1,
        passwordProtected: !!share.password,
        expiresAt: share.expiresAt,
        createdAt: share.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to retrieve shares', error: error.message });
  }
};

// Delete share — scoped by orgId
exports.deleteShare = async (req, res) => {
  try {
    const { shareId } = req.params;

    const share = await Share.findOne({ _id: shareId, orgId: req.orgId });
    if (!share) {
      return res.status(404).json({ message: '❌ Share not found' });
    }

    // Phase 4: only the share creator may delete it.
    if (share.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: you can only delete your own shares' });
    }

    await Share.findByIdAndDelete(shareId);

    res.json({ message: '✅ Share deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to delete share', error: error.message });
  }
};
