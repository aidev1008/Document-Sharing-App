const axios = require("axios");
const fs = require("fs");

const BASE_URL = "http://localhost:5000/api";
const timestamp = Date.now();
let adminToken = null;
let fileId1 = null;
let fileId2 = null;
let shareToken = null;
let multiShareToken = null;

const tests = {
  async registerAdmin() {
    console.log("\n📝 STEP 2: Register Admin User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Admin Guest User",
        email: `admin.guest.${timestamp}@test.com`,
        password: "Password123",
        admin: true
      });
      adminToken = response.data.token;
      console.log("✅ Admin registered successfully");
      console.log(`   User: ${response.data.user.name}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register admin:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async uploadFirstFile() {
    console.log("\n📄 STEP 3: Upload First Test File");
    try {
      const testFilePath = "d:\\documents-share-app\\server\\secret.txt";
      fs.writeFileSync(testFilePath, "Secret Document\nConfidential Information");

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
      console.log("✅ First file 'secret.txt' uploaded successfully");
      console.log(`   File ID: ${fileId1}`);
      fs.unlinkSync(testFilePath);
      return true;
    } catch (error) {
      console.error("❌ Failed to upload file:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async createShareLink() {
    console.log("\n🔗 STEP 4: Create Share Link");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["guest@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      shareToken = response.data.data.token;
      console.log("✅ Share link created successfully");
      console.log(`   Share Token: ${shareToken}`);
      console.log(`   Expires At: ${response.data.data.expiresAt}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to create share:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async guestAccessSharedFile() {
    console.log("\n👤 STEP 5: Guest Accesses Shared Files (Public Endpoint)");
    try {
      const response = await axios.get(`${BASE_URL}/guest-access/${shareToken}`);
      console.log("✅ Guest accessed shared files successfully");
      console.log(`   Files count: ${response.data.data.files?.length || 0}`);
      if (response.data.data.files?.length > 0) {
        const file = response.data.data.files[0];
        console.log(`   File name: ${file.name}`);
        console.log(`   File size: ${file.size} bytes`);
        console.log(`   MIME type: ${file.mimeType}`);
      }
      console.log(`   Shared by: ${response.data.data.sharedBy}`);
      console.log(`   Remaining time: ${response.data.data.remainingTime} minutes`);
      return true;
    } catch (error) {
      console.error("❌ Guest access failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async verifyTokenValidity() {
    console.log("\n✔️  STEP 6: Verify Token Validity (Public Endpoint)");
    try {
      const response = await axios.get(`${BASE_URL}/verify-token/${shareToken}`);
      console.log("✅ Token verified successfully");
      console.log(`   Valid: ${response.data.data.valid}`);
      console.log(`   Expired: ${response.data.data.expired}`);
      console.log(`   Used: ${response.data.data.used}`);
      console.log(`   Expires At: ${response.data.data.expiresAt}`);
      return true;
    } catch (error) {
      console.error("❌ Token verification failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async testInvalidToken() {
    console.log("\n❌ STEP 7: Test Invalid Token (should fail with 404)");
    try {
      const response = await axios.get(`${BASE_URL}/guest-access/invalid-fake-token-xyz`);
      console.log("❌ ERROR: Invalid token was accepted (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 404) {
        console.log("✅ Invalid token correctly rejected (404 Not Found)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Unexpected error status:", error.response?.status);
        return false;
      }
    }
  },

  async verifyInvalidToken() {
    console.log("\n❌ STEP 8: Verify Invalid Token");
    try {
      const response = await axios.get(`${BASE_URL}/verify-token/invalid-fake-token-xyz`);
      console.log("❌ ERROR: Invalid token verification succeeded (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 404) {
        console.log("✅ Invalid token correctly marked as invalid");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Unexpected error status:", error.response?.status);
        return false;
      }
    }
  },

  async uploadSecondFile() {
    console.log("\n📄 STEP 9a: Upload Second File");
    try {
      const testFilePath = "d:\\documents-share-app\\server\\file2.txt";
      fs.writeFileSync(testFilePath, "File 2\nAdditional Content");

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
      console.log("✅ Second file 'file2.txt' uploaded successfully");
      console.log(`   File ID: ${fileId2}`);
      fs.unlinkSync(testFilePath);
      return true;
    } catch (error) {
      console.error("❌ Failed to upload second file:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async createMultiFileShare() {
    console.log("\n🔗 STEP 9b: Create Multi-File Share Link");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1, fileId2],
          sharedWithEmails: ["guest1@example.com", "guest2@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      multiShareToken = response.data.data.token;
      console.log("✅ Multi-file share link created successfully");
      console.log(`   Share Token: ${multiShareToken}`);
      console.log(`   Files count: ${response.data.data.fileIds?.length || 0}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to create multi-file share:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async guestAccessMultipleFiles() {
    console.log("\n👤 STEP 10: Guest Accesses Multiple Files");
    try {
      const response = await axios.get(`${BASE_URL}/guest-access/${multiShareToken}`);
      console.log("✅ Guest accessed multiple shared files successfully");
      console.log(`   Files count: ${response.data.data.files?.length || 0}`);
      if (response.data.data.files) {
        response.data.data.files.forEach((file, index) => {
          console.log(`   File ${index + 1}: ${file.name} (${file.size} bytes)`);
        });
      }
      console.log(`   Recipients: ${response.data.data.recipients?.join(", ") || "N/A"}`);
      return true;
    } catch (error) {
      console.error("❌ Multi-file guest access failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async verifyMultiTokenFileCount() {
    console.log("\n✔️  STEP 11: Verify Token Shows File Count");
    try {
      const response = await axios.get(`${BASE_URL}/verify-token/${multiShareToken}`);
      console.log("✅ Multi-file token verified successfully");
      console.log(`   File Count: ${response.data.data.fileCount}`);
      console.log(`   Valid: ${response.data.data.valid}`);
      console.log(`   Expired: ${response.data.data.expired}`);
      console.log(`   Used: ${response.data.data.used}`);
      
      if (response.data.data.fileCount === 2) {
        console.log("   ✓ File count is correct (2)");
        return true;
      } else {
        console.log(`   ✗ File count mismatch: expected 2, got ${response.data.data.fileCount}`);
        return false;
      }
    } catch (error) {
      console.error("❌ Multi-file token verification failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async testMultipleAccess() {
    console.log("\n🔄 STEP 12: Test Multiple Guest Accesses to Same Token");
    try {
      // First access
      const response1 = await axios.get(`${BASE_URL}/guest-access/${shareToken}`);
      console.log("✅ First guest access successful");

      // Second access to same token
      const response2 = await axios.get(`${BASE_URL}/guest-access/${shareToken}`);
      console.log("✅ Second guest access successful (token reusable)");
      
      return true;
    } catch (error) {
      console.error("❌ Multiple access test failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async verifyResponseStructure() {
    console.log("\n📊 STEP 13: Verify Response Structure");
    try {
      const response = await axios.get(`${BASE_URL}/guest-access/${shareToken}`);
      const data = response.data.data;

      console.log("✅ Verifying response structure:");
      const checks = {
        "has files array": Array.isArray(data.files),
        "has sharedBy field": "sharedBy" in data,
        "has remainingTime field": "remainingTime" in data,
        "has expiresAt field": "expiresAt" in data,
        "status code 200": true
      };

      Object.entries(checks).forEach(([check, passed]) => {
        console.log(`   ${passed ? "✓" : "✗"} ${check}`);
      });

      return Object.values(checks).every(v => v);
    } catch (error) {
      console.error("❌ Structure verification failed:", error.response?.data?.message || error.message);
      return false;
    }
  }
};

async function runTests() {
  console.log("\n🧪 GUEST ACCESS ENDPOINT WITH TOKEN VERIFICATION - FULL TEST SUITE");
  console.log("===================================================================\n");

  // Check server connectivity
  console.log("🔍 Checking server connectivity...");
  try {
    await axios.get(`${BASE_URL.replace('/api', '')}/api/health`, { timeout: 5000 });
    console.log("✅ Server is running and responding\n");
  } catch (error) {
    console.error("❌ Server is not responding. Make sure to run 'npm run dev' first");
    return;
  }

  const results = {
    registerAdmin: await tests.registerAdmin(),
    uploadFile1: await tests.uploadFirstFile(),
    createShare: await tests.createShareLink(),
    guestAccess: await tests.guestAccessSharedFile(),
    verifyToken: await tests.verifyTokenValidity(),
    invalidToken: await tests.testInvalidToken(),
    verifyInvalid: await tests.verifyInvalidToken(),
    uploadFile2: await tests.uploadSecondFile(),
    createMultiShare: await tests.createMultiFileShare(),
    guestMulti: await tests.guestAccessMultipleFiles(),
    verifyMulti: await tests.verifyMultiTokenFileCount(),
    multipleAccess: await tests.testMultipleAccess(),
    verifyStructure: await tests.verifyResponseStructure()
  };

  console.log("\n\n📊 TEST SUMMARY");
  console.log("================");
  const testNames = {
    registerAdmin: "✅ Admin Registration",
    uploadFile1: "✅ Upload First File",
    createShare: "✅ Create Share Link",
    guestAccess: "✅ Guest Access (Public)",
    verifyToken: "✅ Token Verification",
    invalidToken: "✅ Invalid Token (404)",
    verifyInvalid: "✅ Verify Invalid Token",
    uploadFile2: "✅ Upload Second File",
    createMultiShare: "✅ Create Multi-File Share",
    guestMulti: "✅ Guest Multi-File Access",
    verifyMulti: "✅ Verify File Count",
    multipleAccess: "✅ Multiple Accesses",
    verifyStructure: "✅ Response Structure"
  };

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? "✅" : "❌";
    console.log(`${status} ${testNames[test]}`);
  });

  const passedCount = Object.values(results).filter(r => r).length;
  const totalCount = Object.keys(results).length;
  console.log(`\n✅ ${passedCount}/${totalCount} tests passed\n`);

  if (passedCount === totalCount) {
    console.log("🎉 ALL TESTS PASSED! Guest Access System is working correctly.");
  }
}

runTests().catch(console.error);
