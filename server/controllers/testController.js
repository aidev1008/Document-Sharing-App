const User = require('../models/User');
const Document = require('../models/Document');
const Share = require('../models/Share');
const bcryptjs = require('bcryptjs');

// Test route to insert sample data
exports.createTestData = async (req, res) => {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Document.deleteMany({});
    await Share.deleteMany({});

    // Hash passwords properly
    const adminPassword = await bcryptjs.hash('Password123', 10);
    const userPassword = await bcryptjs.hash('Password123', 10);

    // Create test users
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: adminPassword,
      role: 'admin',
    });

    const normalUser = await User.create({
      name: 'Normal User',
      email: 'user@example.com',
      password: userPassword,
      role: 'user',
    });

    // Create test documents
    const folder = await Document.create({
      name: 'My Projects',
      type: 'folder',
      uploadedBy: adminUser._id,
      path: '/',
    });

    const file = await Document.create({
      name: 'Project Proposal.pdf',
      type: 'file',
      uploadedBy: adminUser._id,
      parentFolder: folder._id,
      path: '/My Projects/',
      fileSize: 2048000,
      mimeType: 'application/pdf',
      filePath: '/uploads/proposal.pdf',
    });

    // Create test share
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
    const share = await Share.create({
      fileIds: [file._id],
      sharedWithEmails: ['external@example.com'],
      token: 'test-token-12345-uuid',
      used: false,
      expiresAt,
      createdBy: adminUser._id,
    });

    res.json({
      message: '✅ Test data created successfully',
      data: {
        adminUser,
        normalUser,
        folder,
        file,
        share,
      },
    });
  } catch (error) {
    res.status(400).json({
      message: '❌ Error creating test data',
      error: error.message,
    });
  }
};

// Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find();
    res.json({
      message: '✅ Users retrieved',
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(400).json({
      message: '❌ Error retrieving users',
      error: error.message,
    });
  }
};

// Get all documents
exports.getAllDocuments = async (req, res) => {
  try {
    const documents = await Document.find()
      .populate('uploadedBy', 'name email')
      .populate('parentFolder', 'name');
    res.json({
      message: '✅ Documents retrieved',
      count: documents.length,
      data: documents,
    });
  } catch (error) {
    res.status(400).json({
      message: '❌ Error retrieving documents',
      error: error.message,
    });
  }
};

// Get all shares
exports.getAllShares = async (req, res) => {
  try {
    const shares = await Share.find()
      .populate('fileIds', 'name')
      .populate('createdBy', 'name email');
    res.json({
      message: '✅ Shares retrieved',
      count: shares.length,
      data: shares,
    });
  } catch (error) {
    res.status(400).json({
      message: '❌ Error retrieving shares',
      error: error.message,
    });
  }
};
