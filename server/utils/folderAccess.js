const mongoose = require('mongoose');
const Document = require('../models/Document');
const Share = require('../models/Share');

const toObjectId = (id) =>
  id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id);

// Returns [docId, parentId, grandparentId, ...] walking up the parentFolder
// chain in a single $graphLookup round-trip. Handles the root case (no parent).
exports.getAncestorIds = async (docId) => {
  const oid = toObjectId(docId);
  const result = await Document.aggregate([
    { $match: { _id: oid } },
    {
      $graphLookup: {
        from: 'documents',
        startWith: '$parentFolder',
        connectFromField: 'parentFolder',
        connectToField: '_id',
        as: 'ancestors',
        maxDepth: 50,
      },
    },
    { $project: { _id: 1, ancestors: { _id: 1 } } },
  ]);
  if (!result.length) return [];
  return [result[0]._id, ...result[0].ancestors.map((a) => a._id)];
};

// Given a list of doc IDs that may include folders, return all descendant
// file documents reachable from them (the directly-listed files plus every
// file inside any listed folder, recursively). Used by the guest-link flow
// to flatten folder shares into a downloadable file list.
exports.expandToFiles = async (docIds) => {
  if (!Array.isArray(docIds) || docIds.length === 0) return [];
  const ids = docIds.map(toObjectId);

  const result = await Document.aggregate([
    { $match: { _id: { $in: ids } } },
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
    {
      $project: {
        all: { $concatArrays: [['$$ROOT'], '$descendants'] },
      },
    },
    { $unwind: '$all' },
    { $replaceRoot: { newRoot: '$all' } },
    { $match: { type: 'file' } },
    { $group: { _id: '$_id', doc: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$doc' } },
    { $project: { descendants: 0 } },
  ]);

  return result;
};

// True if any ancestor (including the document itself) appears in an active,
// non-expired share whose recipient list contains userEmail (case-insensitive).
// This is the access primitive for "files inside a shared folder are visible
// to the recipient" — moves and re-parenting are honored at access time.
exports.isAccessibleViaShare = async (docId, userEmail) => {
  if (!userEmail) return false;
  const ancestorIds = await exports.getAncestorIds(docId);
  if (ancestorIds.length === 0) return false;

  const escaped = userEmail.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !!(await Share.exists({
    fileIds: { $in: ancestorIds },
    expiresAt: { $gt: new Date() },
    isActive: { $ne: false },
    sharedWithEmails: { $regex: `^${escaped}$`, $options: 'i' },
  }));
};
