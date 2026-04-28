const Document = require('../models/Document');
const Share = require('../models/Share');
const ROLES = require('../constants/roles');
const path = require('path');

// Upload file
exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: '❌ No file provided' });
    }

    const { parentFolderId } = req.body;

    // If parentFolderId given, verify it belongs to this org
    if (parentFolderId) {
      const parent = await Document.findOne({ _id: parentFolderId, orgId: req.orgId, type: 'folder' });
      if (!parent) {
        return res.status(404).json({ message: '❌ Parent folder not found in your organization' });
      }
    }

    const document = await Document.create({
      name: req.file.originalname,
      type: 'file',
      parentFolder: parentFolderId || null,
      uploadedBy: req.user._id,
      orgId: req.orgId,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      filePath: req.file.filename,
    });

    await document.populate('uploadedBy', 'name email');

    res.status(201).json({
      message: '✅ File uploaded successfully',
      data: {
        _id: document._id,
        name: document.name,
        type: document.type,
        size: document.fileSize,
        mimeType: document.mimeType,
        uploadedBy: req.user.name,
        uploadedAt: document.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ File upload failed', error: error.message });
  }
};

// Create folder
exports.createFolder = async (req, res) => {
  try {
    const { name, parentFolderId } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({ message: '❌ Folder name is required' });
    }

    if (parentFolderId) {
      const parentFolder = await Document.findOne({ _id: parentFolderId, orgId: req.orgId, type: 'folder' });
      if (!parentFolder) {
        return res.status(404).json({ message: '❌ Parent folder not found' });
      }
    }

    const folder = await Document.create({
      name: name.trim(),
      type: 'folder',
      parentFolder: parentFolderId || null,
      uploadedBy: req.user._id,
      orgId: req.orgId,
    });

    await folder.populate('uploadedBy', 'name email');

    res.status(201).json({
      message: '✅ Folder created successfully',
      data: {
        _id: folder._id,
        name: folder.name,
        type: folder.type,
        createdBy: req.user.name,
        createdAt: folder.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Folder creation failed', error: error.message });
  }
};

// Get folder contents — scoped by orgId. Viewers don't navigate folders.
exports.getFolderContents = async (req, res) => {
  try {
    if (req.user.role === ROLES.VIEWER) {
      return res.status(403).json({ message: 'Access denied: viewers cannot browse folders' });
    }

    const { folderId } = req.params;

    const folder = await Document.findOne({ _id: folderId, orgId: req.orgId, type: 'folder' });
    if (!folder) {
      return res.status(404).json({ message: '❌ Folder not found' });
    }

    const contents = await Document.find({ parentFolder: folderId, orgId: req.orgId })
      .populate('uploadedBy', 'name email')
      .sort({ type: 1, name: 1 });

    res.json({
      message: '✅ Folder contents retrieved',
      folderInfo: { id: folder._id, name: folder.name },
      count: contents.length,
      data: contents,
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Error retrieving folder contents', error: error.message });
  }
};

// Get all root documents — scoped by orgId, enriched with share info
// Viewers see ONLY files from active shares where their email is a recipient.
// Other roles see the full root listing of their org.
exports.getAllDocuments = async (req, res) => {
  try {
    const isViewer = req.user.role === ROLES.VIEWER;

    let documents;

    if (isViewer) {
      // A viewer's access is determined by the share grant, NOT by their own
      // orgId. The recipient may have signed up in a different org (or been
      // an existing user in another org) — they should still see anything
      // explicitly shared with their email.
      const userEmail = req.user.email.toLowerCase();
      const escapedEmail = userEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const matchingShares = await Share.find({
        expiresAt: { $gt: new Date() },
        isActive: { $ne: false },
        sharedWithEmails: { $regex: `^${escapedEmail}$`, $options: 'i' },
      });

      const sharedFileIds = [
        ...new Set(matchingShares.flatMap((s) => s.fileIds.map((id) => id.toString()))),
      ];

      if (sharedFileIds.length === 0) {
        return res.json({ message: '✅ Documents retrieved', data: [] });
      }

      // Viewers see shared files flat (no folder hierarchy), files only.
      // No orgId filter — the share record itself is the access grant.
      documents = await Document.find({
        _id: { $in: sharedFileIds },
        type: 'file',
      })
        .populate('uploadedBy', 'name email')
        .sort({ name: 1 });
    } else {
      documents = await Document.find({ parentFolder: null, orgId: req.orgId })
        .populate('uploadedBy', 'name email')
        .sort({ type: 1, name: 1 });
    }

    const enrichedDocuments = await Promise.all(
      documents.map(async (doc) => {
        // Don't leak the full recipient list to viewers
        const sharedWithEmails = isViewer
          ? []
          : await (async () => {
              const shares = await Share.find({ fileIds: doc._id, orgId: req.orgId });
              const emails = [];
              for (const share of shares) {
                if (new Date(share.expiresAt) > new Date() && !share.used) {
                  emails.push(...share.sharedWithEmails);
                }
              }
              return [...new Set(emails)];
            })();

        return {
          _id: doc._id,
          name: doc.name,
          type: doc.type,
          ...(doc.type === 'file' && {
            size: doc.fileSize,
            mimeType: doc.mimeType,
          }),
          uploadedBy: doc.uploadedBy ? doc.uploadedBy.name : 'Unknown',
          sharedWithEmails,
          createdAt: doc.createdAt,
        };
      })
    );

    res.json({
      message: '✅ Documents retrieved',
      data: enrichedDocuments,
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Error retrieving documents', error: error.message });
  }
};

// Get user's own documents — scoped by orgId
exports.getUserDocuments = async (req, res) => {
  try {
    const documents = await Document.find({ uploadedBy: req.user._id, orgId: req.orgId })
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      message: '✅ User documents retrieved',
      count: documents.length,
      data: documents,
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Error retrieving user documents', error: error.message });
  }
};

// Delete document or folder — scoped by orgId
exports.deleteDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    // Always filter by orgId to prevent cross-org access
    const document = await Document.findOne({ _id: documentId, orgId: req.orgId });
    if (!document) {
      return res.status(404).json({ message: '❌ Document not found' });
    }

    // Editors can only delete their own documents
    if (req.user.role === ROLES.EDITOR &&
        document.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: you can only delete your own files' });
    }

    if (document.type === 'folder') {
      const contents = await Document.findOne({ parentFolder: documentId, orgId: req.orgId });
      if (contents) {
        return res.status(400).json({ message: '❌ Folder is not empty. Delete all contents first.' });
      }
    } else if (document.type === 'file' && document.filePath) {
      const fs = require('fs');
      const filePath = path.join(__dirname, '../uploads', document.filePath);
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (fsError) {
        console.error('Error deleting file from disk:', fsError);
      }
    }

    await Document.findByIdAndDelete(documentId);

    res.json({ message: '✅ Document deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: '❌ Error deleting document', error: error.message });
  }
};
