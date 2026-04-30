const Document = require('../models/Document');

// Phase 4: enforces document-level ownership. Looks up the doc by the route's
// :documentId or :fileId param and rejects unless req.user._id matches uploadedBy.
// Attaches the resolved doc to req.document so the controller can skip a re-fetch.
exports.requireDocumentOwner = async (req, res, next) => {
  try {
    const id = req.params.documentId || req.params.fileId;
    const doc = await Document.findById(id);
    if (!doc) {
      return res.status(404).json({ message: '❌ Document not found' });
    }
    if (doc.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: not the owner' });
    }
    req.document = doc;
    next();
  } catch (err) {
    res.status(500).json({ message: '❌ Ownership check failed', error: err.message });
  }
};
