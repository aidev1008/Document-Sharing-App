const axios = require("axios");
const fs = require("fs");

const BASE_URL = "http://localhost:5000/api";
const timestamp = Date.now();
let adminToken = null;
let normalUserToken = null;
let folderId = null;
let fileId = null;

const tests = {
  async registerAdmin() {
    console.log("\n📝 STEP 2: Register Admin User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Admin List User",
        email: `admin.list.${timestamp}@test.com`,
        password: "Password123",
        admin: true
      });
      adminToken = response.data.token;
      console.log("✅ Admin registered successfully");
      console.log(`   Token: ${adminToken.substring(0, 30)}...`);
      console.log(`   User: ${response.data.user.name}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register admin:", error.response?.data || error.message);
      return false;
    }
  },

  async createFolder() {
    console.log("\n📁 STEP 3: Create a Folder");
    try {
      const response = await axios.post(
        `${BASE_URL}/documents/folder`,
        { name: "Reports" },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      folderId = response.data.data.id;
      console.log("✅ Folder 'Reports' created successfully");
      console.log(`   Folder ID: ${folderId}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to create folder:", error.response?.data || error.message);
      return false;
    }
  },

  async uploadFile() {
    console.log("\n📄 STEP 4: Upload a Test File");
    try {
      // Create a test file
      const testFilePath = "d:\\documents-share-app\\server\\report.txt";
      fs.writeFileSync(testFilePath, "Test report content\nCreated on 2026-03-13");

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

      if (response.data.data && response.data.data.id) {
        fileId = response.data.data.id;
      } else if (response.data.data && response.data.data._id) {
        fileId = response.data.data._id;
      }

      console.log("✅ File 'report.txt' uploaded successfully");
      console.log(`   File ID: ${fileId}`);
      console.log(`   File: ${response.data.data.name}`);
      
      // Clean up
      fs.unlinkSync(testFilePath);
      return true;
    } catch (error) {
      console.error("❌ Failed to upload file:", error.response?.data || error.message);
      return false;
    }
  },

  async getDocumentsAsAdmin() {
    console.log("\n📋 STEP 5: Get Documents List as Admin");
    try {
      const response = await axios.get(
        `${BASE_URL}/documents`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      console.log("✅ Documents retrieved successfully");
      console.log(`   Response structure:`);
      console.log(`   - Has 'files' array: ${Array.isArray(response.data.files)}`);
      console.log(`   - Has 'folders' array: ${Array.isArray(response.data.folders)}`);
      console.log(`   - Files count: ${response.data.files?.length || 0}`);
      console.log(`   - Folders count: ${response.data.folders?.length || 0}`);

      // Check for sharedWithEmails field
      if (response.data.files && response.data.files.length > 0) {
        const firstFile = response.data.files[0];
        console.log(`   - First file has 'sharedWithEmails': ${'sharedWithEmails' in firstFile}`);
        console.log(`   - sharedWithEmails is array: ${Array.isArray(firstFile.sharedWithEmails)}`);
        console.log(`   - sharedWithEmails value: ${JSON.stringify(firstFile.sharedWithEmails)}`);
      }

      console.log("\n   Full response:");
      console.log(JSON.stringify(response.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to get documents:", error.response?.data || error.message);
      return false;
    }
  },

  async registerNormalUser() {
    console.log("\n👤 STEP 6: Register Normal User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Normal List User",
        email: `user.list.${timestamp}@test.com`,
        password: "Password123",
        admin: false
      });
      normalUserToken = response.data.token;
      console.log("✅ Normal user registered successfully");
      console.log(`   Token: ${normalUserToken.substring(0, 30)}...`);
      console.log(`   User: ${response.data.user.name}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register normal user:", error.response?.data || error.message);
      return false;
    }
  },

  async getDocumentsAsNormalUser() {
    console.log("\n📋 STEP 7: Get Documents List as Normal User");
    try {
      const response = await axios.get(
        `${BASE_URL}/documents`,
        { headers: { Authorization: `Bearer ${normalUserToken}` } }
      );

      console.log("✅ Documents retrieved successfully by normal user");
      console.log(`   Files count: ${response.data.files?.length || 0}`);
      console.log(`   Folders count: ${response.data.folders?.length || 0}`);
      console.log(`   Has same structure as admin view: ${Array.isArray(response.data.files) && Array.isArray(response.data.folders)}`);
      
      return true;
    } catch (error) {
      console.error("❌ Failed to get documents as normal user:", error.response?.data || error.message);
      return false;
    }
  },

  async testWithoutToken() {
    console.log("\n🔒 STEP 8: Test Without Token (should fail)");
    try {
      const response = await axios.get(`${BASE_URL}/documents`);
      console.log("❌ ERROR: Request succeeded without token (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 401) {
        console.log("✅ Correctly rejected without token (401 Unauthorized)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error type:", error.response?.data || error.message);
        return false;
      }
    }
  }
};

async function runTests() {
  console.log("\n🧪 DOCUMENTS LIST API - FULL TEST SUITE");
  console.log("========================================\n");

  const results = {
    adminRegister: await tests.registerAdmin(),
    createFolder: await tests.createFolder(),
    uploadFile: await tests.uploadFile(),
    getDocsAdmin: await tests.getDocumentsAsAdmin(),
    registerNormalUser: await tests.registerNormalUser(),
    getDocsNormalUser: await tests.getDocumentsAsNormalUser(),
    testNoToken: await tests.testWithoutToken()
  };

  console.log("\n\n📊 TEST SUMMARY");
  console.log("================");
  const testNames = {
    adminRegister: "✅ Admin Registration",
    createFolder: "✅ Create Folder",
    uploadFile: "✅ Upload File",
    getDocsAdmin: "✅ Get Documents (Admin)",
    registerNormalUser: "✅ Register Normal User",
    getDocsNormalUser: "✅ Get Documents (Normal User)",
    testNoToken: "✅ Reject Without Token"
  };

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? "✅" : "❌";
    console.log(`${status} ${testNames[test]}`);
  });

  const passedCount = Object.values(results).filter(r => r).length;
  const totalCount = Object.keys(results).length;
  console.log(`\n✅ ${passedCount}/${totalCount} tests passed\n`);

  if (passedCount === totalCount) {
    console.log("🎉 ALL TESTS PASSED! Documents List API is working correctly.");
  }
}

runTests().catch(console.error);
