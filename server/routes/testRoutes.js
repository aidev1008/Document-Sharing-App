const express = require('express');
const {
  createTestData,
  getAllUsers,
  getAllDocuments,
  getAllShares,
} = require('../controllers/testController');

const router = express.Router();

// Test routes
router.post('/test/create-data', createTestData);
router.get('/test/users', getAllUsers);
router.get('/test/documents', getAllDocuments);
router.get('/test/shares', getAllShares);

module.exports = router;
