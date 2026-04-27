const mongoose = require('mongoose');
const Document = require('../models/Document');
const Share = require('../models/Share');
const User = require('../models/User');

// GET /api/dashboard — org-level analytics
exports.getDashboard = async (req, res) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.orgId);
    const now = new Date();

    // Run all aggregations in parallel for performance
    const [
      totalFiles,
      totalFolders,
      shareStats,
      totalUsers,
      recentAccessLogs,
    ] = await Promise.all([
      // Total files in org
      Document.countDocuments({ orgId, type: 'file' }),

      // Total folders in org
      Document.countDocuments({ orgId, type: 'folder' }),

      // Share statistics via aggregation
      Share.aggregate([
        { $match: { orgId } },
        {
          $group: {
            _id: null,
            totalShares: { $sum: 1 },
            activeLinks: {
              $sum: {
                $cond: [
                  { $and: [{ $gt: ['$expiresAt', now] }, { $eq: ['$used', false] }] },
                  1,
                  0,
                ],
              },
            },
            expiredLinks: {
              $sum: {
                $cond: [
                  { $or: [{ $lte: ['$expiresAt', now] }, { $eq: ['$used', true] }] },
                  1,
                  0,
                ],
              },
            },
            totalDownloads: { $sum: '$downloadCount' },
          },
        },
      ]),

      // Total users in org
      User.countDocuments({ orgId }),

      // Recent 50 access log entries across all shares in org
      // Enriched with sharedBy name, file name, and recipient emails
      Share.aggregate([
        { $match: { orgId, 'accessLog.0': { $exists: true } } },
        { $unwind: '$accessLog' },
        { $sort: { 'accessLog.timestamp': -1 } },
        { $limit: 50 },
        // Look up the user who created the share
        {
          $lookup: {
            from: 'users',
            localField: 'createdBy',
            foreignField: '_id',
            as: '_creator',
          },
        },
        { $unwind: { path: '$_creator', preserveNullAndEmptyArrays: true } },
        // Look up the downloaded file (if fileId was recorded)
        {
          $lookup: {
            from: 'documents',
            localField: 'accessLog.fileId',
            foreignField: '_id',
            as: '_file',
          },
        },
        { $unwind: { path: '$_file', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            sharedBy: { $ifNull: ['$_creator.name', 'Unknown'] },
            fileName: {
              $ifNull: [
                '$_file.name',
                { $ifNull: ['$accessLog.documentName', 'Deleted File'] },
              ],
            },
            mimeType: { $ifNull: ['$_file.mimeType', null] },
            recipientEmails: '$sharedWithEmails',
            timestamp: '$accessLog.timestamp',
          },
        },
      ]),
    ]);

    const stats = shareStats[0] || {
      totalShares: 0,
      activeLinks: 0,
      expiredLinks: 0,
      totalDownloads: 0,
    };

    res.json({
      message: '✅ Dashboard data retrieved',
      data: {
        totalFiles,
        totalFolders,
        totalUsers,
        totalShares: stats.totalShares,
        activeLinks: stats.activeLinks,
        expiredLinks: stats.expiredLinks,
        totalDownloads: stats.totalDownloads,
        recentAccessLogs,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to load dashboard', error: error.message });
  }
};
