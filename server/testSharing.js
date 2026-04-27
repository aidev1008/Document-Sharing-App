const axios = require("axios");
const fs = require("fs");

const BASE_URL = "http://localhost:5000/api";
const timestamp = Date.now();
let adminToken = null;
let normalUserToken = null;
let fileId1 = null;
let fileId2 = null;
let shareToken = null;
let shareId = null;

const tests = {
  async registerAdmin() {
    console.log("\n📝 STEP 3: Register Admin User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Admin Share User",
        email: `admin.share.${timestamp}@test.com`,
        password: "Password123",
        admin: true
      });
      adminToken = response.data.token;
      console.log("✅ Admin registered successfully");
      console.log(`   User: ${response.data.user.name}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register admin:");
      if (error.response?.data) {
        console.error("   Error:", error.response.data);
      } else if (error.message) {
        console.error("   Error:", error.message);
      } else {
        console.error("   Error:", error);
      }
      return false;
    }
  },

  async uploadFirstFile() {
    console.log("\n📄 STEP 4: Upload First Test File");
    try {
      const testFilePath = "d:\\documents-share-app\\server\\confidential.txt";
      fs.writeFileSync(testFilePath, "Confidential Report\nCreated on 2026-03-13");

      const FormData = require("form-data");
      const form = new FormData();
      form.append("file", fs.createReadStream(testFilePath));

      const response = await axios.post(
        `${BASE_URL}/documents/upload`,
        form,
        {
          headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${adminToken}`
          }
        }
      );

      fileId1 = response.data.data.id || response.data.data._id;
      console.log("✅ First file 'confidential.txt' uploaded successfully");
      console.log(`   File ID: ${fileId1}`);
      fs.unlinkSync(testFilePath);
      return true;
    } catch (error) {
      console.error("❌ Failed to upload file:", error.response?.data || error.message);
      return false;
    }
  },

  async createShareLink() {
    console.log("\n🔗 STEP 5: Create Share Link");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["recipient@example.com", "another@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      shareToken = response.data.data.token;
      shareId = response.data.data.shareId;
      console.log("✅ Share link created successfully");
      console.log(`   Share Token: ${shareToken}`);
      console.log(`   Share ID: ${shareId}`);
      console.log(`   Expires At: ${response.data.data.expiresAt}`);
      console.log(`   Recipients: ${response.data.data.sharedWithEmails.join(", ")}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to create share:", error.response?.data || error.message);
      return false;
    }
  },

  async getShareInfoByToken() {
    console.log("\n📋 STEP 6: Get Share Info By Token (Public Endpoint)");
    try {
      const response = await axios.get(`${BASE_URL}/share/${shareToken}`);
      console.log("✅ Share info retrieved successfully");
      console.log(`   Files count: ${response.data.data.fileIds?.length || 0}`);
      console.log(`   Recipients: ${response.data.data.sharedWithEmails.join(", ")}`);
      console.log(`   Used: ${response.data.data.used}`);
      console.log(`   Expires At: ${response.data.data.expiresAt}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to get share info:", error.response?.data || error.message);
      return false;
    }
  },

  async listAllShares() {
    console.log("\n📂 STEP 7: List All Shares (Admin)");
    try {
      const response = await axios.get(
        `${BASE_URL}/shares`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("✅ Shares retrieved successfully");
      console.log(`   Total shares: ${response.data.data.length}`);
      if (response.data.data.length > 0) {
        console.log(`   First share token: ${response.data.data[0].token}`);
        console.log(`   First share used: ${response.data.data[0].used}`);
      }
      return true;
    } catch (error) {
      console.error("❌ Failed to list shares:", error.response?.data || error.message);
      return false;
    }
  },

  async registerNormalUser() {
    console.log("\n👤 STEP 8: Register Normal User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Normal Share User",
        email: `user.share.${timestamp}@test.com`,
        password: "Password123",
        admin: false
      });
      normalUserToken = response.data.token;
      console.log("✅ Normal user registered successfully");
      console.log(`   User: ${response.data.user.name}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register normal user:", error.response?.data || error.message);
      return false;
    }
  },

  async testNormalUserCreateShare() {
    console.log("\n❌ STEP 9: Try Creating Share As Normal User (should fail)");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["test@example.com"]
        },
        { headers: { Authorization: `Bearer ${normalUserToken}` } }
      );
      console.log("❌ ERROR: Normal user was able to create share (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 403) {
        console.log("✅ Normal user correctly blocked (403 Forbidden)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Unexpected error:", error.response?.data || error.message);
        return false;
      }
    }
  },

  async testInvalidEmail() {
    console.log("\n❌ STEP 10: Test Invalid Email Format (should fail)");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["invalid-email"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("❌ ERROR: Invalid email was accepted (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 400) {
        console.log("✅ Invalid email correctly rejected (400 Bad Request)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Unexpected error:", error.response?.data || error.message);
        return false;
      }
    }
  },

  async uploadSecondFile() {
    console.log("\n📄 STEP 11a: Upload Second Test File");
    try {
      const testFilePath = "d:\\documents-share-app\\server\\another.txt";
      fs.writeFileSync(testFilePath, "Another file\nFor multi-file sharing");

      const FormData = require("form-data");
      const form = new FormData();
      form.append("file", fs.createReadStream(testFilePath));

      const response = await axios.post(
        `${BASE_URL}/documents/upload`,
        form,
        {
          headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${adminToken}`
          }
        }
      );

      fileId2 = response.data.data.id || response.data.data._id;
      console.log("✅ Second file 'another.txt' uploaded successfully");
      console.log(`   File ID: ${fileId2}`);
      fs.unlinkSync(testFilePath);
      return true;
    } catch (error) {
      console.error("❌ Failed to upload second file:", error.response?.data || error.message);
      return false;
    }
  },

  async shareMultipleFiles() {
    console.log("\n🔗 STEP 11b: Share Multiple Files at Once");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1, fileId2],
          sharedWithEmails: ["user1@example.com", "user2@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      console.log("✅ Multiple files shared successfully");
      console.log(`   Share Token: ${response.data.data.token}`);
      console.log(`   Files count: ${response.data.data.fileIds?.length || 0}`);
      console.log(`   Recipients: ${response.data.data.sharedWithEmails.join(", ")}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to share multiple files:", error.response?.data || error.message);
      return false;
    }
  },

  async deleteShare() {
    console.log("\n🗑️  STEP 12: Delete a Share");
    try {
      const response = await axios.delete(
        `${BASE_URL}/share/${shareId}`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("✅ Share deleted successfully");
      console.log(`   Message: ${response.data.message}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to delete share:", error.response?.data || error.message);
      return false;
    }
  },

  async verifyShareDeleted() {
    console.log("\n🔍 STEP 13: Verify Share Is Deleted");
    try {
      const response = await axios.get(`${BASE_URL}/share/${shareToken}`);
      console.log("❌ ERROR: Share still exists (should have been deleted)");
      return false;
    } catch (error) {
      if (error.response?.status === 404) {
        console.log("✅ Share correctly not found (404 Not Found)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Unexpected error:", error.response?.data || error.message);
        return false;
      }
    }
  },

  async testNormalUserListShares() {
    console.log("\n👤 STEP 14: Test Normal User List Shares");
    try {
      const response = await axios.get(
        `${BASE_URL}/shares`,
        { headers: { Authorization: `Bearer ${normalUserToken}` } }
      );
      console.log("✅ Normal user shares retrieved");
      console.log(`   Total shares created by user: ${response.data.data.length}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to list normal user shares:", error.response?.data || error.message);
      return false;
    }
  }
};

async function runTests() {
  console.log("\n🧪 SHARING SYSTEM WITH UUID TOKENS - FULL TEST SUITE");
  console.log("=====================================================\n");

  // Test server connectivity first
  console.log("🔍 Checking server connectivity...");
  try {
    const healthCheck = await axios.get(`${BASE_URL.replace('/api', '')}/api/health`, { timeout: 5000 });
    console.log("✅ Server is running and responding");
  } catch (error) {
    console.error("❌ Server is not responding. Error:", error.message);
    console.log("   Make sure to run 'npm run dev' first");
    return;
  }

  const results = {
    registerAdmin: await tests.registerAdmin(),
    uploadFile1: await tests.uploadFirstFile(),
    createShare: await tests.createShareLink(),
    getShareInfo: await tests.getShareInfoByToken(),
    listShares: await tests.listAllShares(),
    registerNormalUser: await tests.registerNormalUser(),
    testNormalUser: await tests.testNormalUserCreateShare(),
    testInvalidEmail: await tests.testInvalidEmail(),
    uploadFile2: await tests.uploadSecondFile(),
    shareMultiple: await tests.shareMultipleFiles(),
    deleteShare: await tests.deleteShare(),
    verifyDelete: await tests.verifyShareDeleted(),
    normalUserListShares: await tests.testNormalUserListShares()
  };

  console.log("\n\n📊 TEST SUMMARY");
  console.log("================");
  const testNames = {
    registerAdmin: "✅ Admin Registration",
    uploadFile1: "✅ Upload First File",
    createShare: "✅ Create Share Link",
    getShareInfo: "✅ Get Share Info (Public)",
    listShares: "✅ List Shares (Admin)",
    registerNormalUser: "✅ Register Normal User",
    testNormalUser: "✅ Reject Normal User Share",
    testInvalidEmail: "✅ Reject Invalid Email",
    uploadFile2: "✅ Upload Second File",
    shareMultiple: "✅ Share Multiple Files",
    deleteShare: "✅ Delete Share",
    verifyDelete: "✅ Verify Deletion",
    normalUserListShares: "✅ Normal User List Shares"
  };

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? "✅" : "❌";
    console.log(`${status} ${testNames[test]}`);
  });

  const passedCount = Object.values(results).filter(r => r).length;
  const totalCount = Object.keys(results).length;
  console.log(`\n✅ ${passedCount}/${totalCount} tests passed\n`);

  if (passedCount === totalCount) {
    console.log("🎉 ALL TESTS PASSED! Sharing System is working correctly.");
  }
}

runTests().catch(console.error);
