const Document = require('../models/Document');
const Share = require('../models/Share');
const path = require('path');
const { isAccessibleViaShare } = require('../utils/folderAccess');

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

// Get folder contents.
// Owner mode: caller owns the folder in their org → list children scoped by orgId.
// Share mode: the folder (or any ancestor) is in an active share for the caller's
// email → list children without an orgId scope (cross-org navigation).
exports.getFolderContents = async (req, res) => {
  try {
    const { folderId } = req.params;

    const folder = await Document.findOne({ _id: folderId, type: 'folder' });
    if (!folder) {
      return res.status(404).json({ message: '❌ Folder not found' });
    }

    const isOwner =
      folder.orgId.toString() === req.orgId.toString() &&
      folder.uploadedBy.toString() === req.user._id.toString();

    if (!isOwner) {
      const granted = await isAccessibleViaShare(folder._id, req.user.email);
      if (!granted) {
        return res.status(403).json({ message: 'Access denied: not the owner and not shared with you' });
      }
    }

    // For owner navigation, restrict by orgId. For share-based navigation, the
    // grant flows through the parent chain so children are reachable regardless
    // of orgId — children of a shared folder ARE the shared content.
    const filter = isOwner
      ? { parentFolder: folderId, orgId: req.orgId }
      : { parentFolder: folderId };

    const contents = await Document.find(filter)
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

// Get caller's root-level documents, enriched with share info.
// Phase 7: ownership-based — every authenticated user gets their own root listing.
// "Shared With Me" lives at GET /documents/shared.
exports.getAllDocuments = async (req, res) => {
  try {
    const documents = await Document.find({
      parentFolder: null,
      orgId: req.orgId,
      uploadedBy: req.user._id,
    })
      .populate('uploadedBy', 'name email')
      .sort({ type: 1, name: 1 });

    const enrichedDocuments = await Promise.all(
      documents.map(async (doc) => {
        const shares = await Share.find({ fileIds: doc._id, orgId: req.orgId });
        const emails = [];
        for (const share of shares) {
          if (new Date(share.expiresAt) > new Date() && !share.used) {
            emails.push(...share.sharedWithEmails);
          }
        }
        const sharedWithEmails = [...new Set(emails)];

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

// Phase 2: Files shared with the caller's email. Cross-org by design — the
// share grant is established by email match, not org membership.
exports.getSharedDocuments = async (req, res) => {
  try {
    const userEmail = req.user.email.toLowerCase();
    const escaped = userEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const shares = await Share.find({
      expiresAt: { $gt: new Date() },
      isActive: { $ne: false },
      sharedWithEmails: { $regex: `^${escaped}$`, $options: 'i' },
    }).select('fileIds expiresAt createdBy');

    const fileIds = [
      ...new Set(shares.flatMap((s) => s.fileIds.map((id) => id.toString()))),
    ];

    if (fileIds.length === 0) {
      return res.json({ message: '✅ Shared documents retrieved', count: 0, data: [] });
    }

    // Return everything reachable: the directly-shared items PLUS every
    // descendant of any shared folder. The client uses "parent not in this
    // set" to identify tree roots, so it doesn't need a separate flag.
    const directlyShared = await Document.find({ _id: { $in: fileIds } });
    const sharedFolderIds = directlyShared
      .filter((d) => d.type === 'folder')
      .map((f) => f._id);

    let descendants = [];
    if (sharedFolderIds.length > 0) {
      descendants = await Document.aggregate([
        { $match: { _id: { $in: sharedFolderIds } } },
        {
          $graphLookup: {
            from: 'documents',
            startWith: '$_id',
            connectFromField: '_id',
            connectToField: 'parentFolder',
            as: 'descendants',
            maxDepth: 50,
          },
        },
        { $project: { descendants: 1 } },
        { $unwind: '$descendants' },
        { $replaceRoot: { newRoot: '$descendants' } },
      ]);
    }

    // Combine + dedupe (a doc directly shared could also be a descendant of
    // another shared folder)
    const seen = new Set();
    const combined = [...directlyShared, ...descendants].filter((d) => {
      const id = d._id.toString();
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    // Aggregate results aren't Mongoose docs — re-hydrate just for populate.
    // Cheaper alternative: do a final Document.find on the combined IDs.
    const documents = await Document.find({ _id: { $in: combined.map((d) => d._id) } })
      .populate('uploadedBy', 'name email')
      .sort({ type: 1, name: 1 });

    res.json({
      message: '✅ Shared documents retrieved',
      count: documents.length,
      data: documents,
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Error retrieving shared documents', error: error.message });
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

    // Phase 4: ownership-based access control. Only the uploader may delete.
    // Admin no longer has org-wide delete authority — file owner has full control.
    if (document.uploadedBy.toString() !== req.user._id.toString()) {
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
