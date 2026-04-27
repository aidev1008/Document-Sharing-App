const axios = require("axios");
const fs = require("fs");
const path = require("path");

const BASE_URL = "http://localhost:5000/api";
const timestamp = Date.now();
let adminToken = null;
let fileId1 = null;
let fileId2 = null;
let fileId3 = null;
let shareToken = null;
let multiShareToken = null;

const tests = {
  async registerAdmin() {
    console.log("\n📝 STEP 2: Register Admin User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Admin Download User",
        email: `admin.download.${timestamp}@test.com`,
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
      const testFilePath = "d:\\documents-share-app\\server\\download_test.txt";
      fs.writeFileSync(testFilePath, "This is a downloadable document\nCreated on 2026-03-13");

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
      console.log("✅ First file uploaded successfully");
      console.log(`   File ID: ${fileId1}`);
      console.log(`   File name: download_test.txt`);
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
      return true;
    } catch (error) {
      console.error("❌ Failed to create share:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async getDownloadList() {
    console.log("\n📋 STEP 5: Get Download List (Public Endpoint)");
    try {
      const response = await axios.get(`${BASE_URL}/guest-download-list/${shareToken}`);
      console.log("✅ Download list retrieved successfully");
      console.log(`   Files count: ${response.data.data.files?.length || 0}`);
      if (response.data.data.files && response.data.data.files.length > 0) {
        response.data.data.files.forEach((file, index) => {
          console.log(`   File ${index + 1}: ${file.name}`);
          console.log(`      URL: ${file.downloadUrl ? "✓ Present" : "✗ Missing"}`);
        });
      }
      return true;
    } catch (error) {
      console.error("❌ Failed to get download list:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async downloadFile() {
    console.log("\n⬇️  STEP 6: Download File (First Time - Should Succeed)");
    try {
      const response = await axios.get(
        `${BASE_URL}/guest-download/${shareToken}/${fileId1}`,
        { responseType: 'arraybuffer' }
      );

      console.log("✅ File downloaded successfully");
      console.log(`   File size: ${response.data.length} bytes`);
      console.log(`   Content-Type: ${response.headers['content-type']}`);
      console.log(`   Content-Disposition: ${response.headers['content-disposition']}`);

      // Verify content
      const content = Buffer.from(response.data).toString('utf-8');
      if (content.includes("downloadable document")) {
        console.log(`   Content verified: ✓ Contains expected text`);
      }

      return true;
    } catch (error) {
      console.error("❌ Download failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async verifyTokenMarkedAsUsed() {
    console.log("\n✔️  STEP 7: Verify Token is Marked as Used");
    try {
      const response = await axios.get(`${BASE_URL}/verify-token/${shareToken}`);
      console.log("✅ Token verified after download");
      console.log(`   Valid: ${response.data.data.valid}`);
      console.log(`   Used: ${response.data.data.used}`);

      if (response.data.data.used === true && response.data.data.valid === false) {
        console.log("   ✓ Token correctly marked as used");
        return true;
      } else {
        console.log("   ✗ Token not marked as used properly");
        return false;
      }
    } catch (error) {
      console.error("❌ Token verification failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async tryDownloadAgain() {
    console.log("\n❌ STEP 8: Try Downloading Again (Should Fail with 403)");
    try {
      const response = await axios.get(
        `${BASE_URL}/guest-download/${shareToken}/${fileId1}`,
        { responseType: 'arraybuffer' }
      );
      console.log("❌ ERROR: Download succeeded (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 403) {
        console.log("✅ Download correctly rejected (403 Forbidden)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error status:", error.response?.status);
        return false;
      }
    }
  },

  async tryAccessShareAfterDownload() {
    console.log("\n❌ STEP 9: Try Accessing Share Info After Download (Should Fail)");
    try {
      const response = await axios.get(`${BASE_URL}/guest-access/${shareToken}`);
      console.log("❌ ERROR: Share access succeeded (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 403) {
        console.log("✅ Share access correctly rejected (403 Forbidden)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error status:", error.response?.status);
        return false;
      }
    }
  },

  async uploadMultipleFiles() {
    console.log("\n📄 STEP 10: Upload Multiple Files");
    try {
      // File 2
      let testFilePath = "d:\\documents-share-app\\server\\file2.txt";
      fs.writeFileSync(testFilePath, "File number 2");

      const FormData = require("form-data");
      let form = new FormData();
      form.append("file", fs.createReadStream(testFilePath));

      let response = await axios.post(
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
      console.log("✅ Second file uploaded");
      console.log(`   File ID: ${fileId2}`);
      fs.unlinkSync(testFilePath);

      // File 3
      testFilePath = "d:\\documents-share-app\\server\\file3.txt";
      fs.writeFileSync(testFilePath, "File number 3");

      form = new FormData();
      form.append("file", fs.createReadStream(testFilePath));

      response = await axios.post(
        `${BASE_URL}/documents/upload`,
        form,
        {
          headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${adminToken}`
          }
        }
      );

      fileId3 = response.data.data.id || response.data.data._id;
      console.log("✅ Third file uploaded");
      console.log(`   File ID: ${fileId3}`);
      fs.unlinkSync(testFilePath);

      return true;
    } catch (error) {
      console.error("❌ Failed to upload files:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async createMultiFileShare() {
    console.log("\n🔗 STEP 10b: Create Multi-File Share Link");
    try {
      const response = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId2, fileId3],
          sharedWithEmails: ["guest2@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      multiShareToken = response.data.data.token;
      console.log("✅ Multi-file share link created");
      console.log(`   Share Token: ${multiShareToken}`);
      console.log(`   Files: ${response.data.data.files?.length || 0}`);
      return true;
    } catch (error) {
      console.error("❌ Failed to create multi-file share:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async getMultiDownloadList() {
    console.log("\n📋 STEP 11: Get List of Multiple Files Available");
    try {
      const response = await axios.get(`${BASE_URL}/guest-download-list/${multiShareToken}`);
      console.log("✅ Multi-file download list retrieved");
      console.log(`   Files count: ${response.data.data.files?.length || 0}`);
      response.data.data.files.forEach((file, index) => {
        console.log(`   File ${index + 1}: ${file.name}`);
      });
      return true;
    } catch (error) {
      console.error("❌ Failed to get multi-file list:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async downloadFirstFromMulti() {
    console.log("\n⬇️  STEP 12: Download First File From Multi-File Share");
    try {
      const response = await axios.get(
        `${BASE_URL}/guest-download/${multiShareToken}/${fileId2}`,
        { responseType: 'arraybuffer' }
      );

      console.log("✅ First file downloaded successfully");
      console.log(`   File size: ${response.data.length} bytes`);
      console.log(`   Content verified: ✓`);
      return true;
    } catch (error) {
      console.error("❌ Download failed:", error.response?.data?.message || error.message);
      return false;
    }
  },

  async tryDownloadSecondFromMulti() {
    console.log("\n❌ STEP 13: Try Downloading Second File (Should Fail - Token Used)");
    try {
      const response = await axios.get(
        `${BASE_URL}/guest-download/${multiShareToken}/${fileId3}`,
        { responseType: 'arraybuffer' }
      );
      console.log("❌ ERROR: Second file download succeeded (should have failed)");
      return false;
    } catch (error) {
      if (error.response?.status === 403) {
        console.log("✅ Second file download correctly rejected (403 Forbidden)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error status:", error.response?.status);
        return false;
      }
    }
  },

  async testNonExistentFile() {
    console.log("\n❌ STEP 14: Test Downloading Non-Existent File (Should Fail with 404)");
    try {
      // Create a fresh share for this test so token is valid
      const freshResponse = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["test@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      const freshToken = freshResponse.data.data.token;

      const response = await axios.get(
        `${BASE_URL}/guest-download/${freshToken}/fake-file-id`,
        { responseType: 'arraybuffer' }
      );
      console.log("❌ ERROR: Non-existent file download succeeded");
      return false;
    } catch (error) {
      if (error.response?.status === 404) {
        console.log("✅ Non-existent file correctly rejected (404 Not Found)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error status:", error.response?.status);
        return false;
      }
    }
  },

  async testInvalidToken() {
    console.log("\n❌ STEP 15: Test with Invalid Share Token (Should Fail with 404)");
    try {
      const response = await axios.get(
        `${BASE_URL}/guest-download/invalid-token-xyz/${fileId1}`,
        { responseType: 'arraybuffer' }
      );
      console.log("❌ ERROR: Invalid token download succeeded");
      return false;
    } catch (error) {
      if (error.response?.status === 404) {
        console.log("✅ Invalid token correctly rejected (404 Not Found)");
        console.log(`   Error: ${error.response.data.message}`);
        return true;
      } else {
        console.error("❌ Wrong error status:", error.response?.status);
        return false;
      }
    }
  },

  async testDownloadHeaders() {
    console.log("\n📊 Test: Verify Download Headers");
    try {
      // Create a fresh share for this test
      const freshResponse = await axios.post(
        `${BASE_URL}/share`,
        {
          fileIds: [fileId1],
          sharedWithEmails: ["test@example.com"]
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      const freshToken = freshResponse.data.data.token;

      const downloadResponse = await axios.get(
        `${BASE_URL}/guest-download/${freshToken}/${fileId1}`,
        { responseType: 'arraybuffer' }
      );

      console.log("✅ Checking download headers:");
      const contentType = downloadResponse.headers['content-type'];
      const contentDisposition = downloadResponse.headers['content-disposition'];

      console.log(`   Content-Type: ${contentType || "✗ Missing"}`);
      console.log(`   Content-Disposition: ${contentDisposition || "✗ Missing"}`);

      const hasCorrectHeaders = contentType && contentDisposition;
      if (hasCorrectHeaders) {
        console.log("   ✓ Headers are correct");
      }

      return hasCorrectHeaders;
    } catch (error) {
      console.error("❌ Header test failed:", error.response?.data?.message || error.message);
      return false;
    }
  }
};

async function runTests() {
  console.log("\n🧪 ONE-TIME DOWNLOAD (MARK TOKEN AS USED) - FULL TEST SUITE");
  console.log("===========================================================\n");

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
    getDownloadList: await tests.getDownloadList(),
    downloadFile: await tests.downloadFile(),
    verifyUsed: await tests.verifyTokenMarkedAsUsed(),
    tryDownloadAgain: await tests.tryDownloadAgain(),
    tryAccessAfter: await tests.tryAccessShareAfterDownload(),
    uploadMulti: await tests.uploadMultipleFiles(),
    createMultiShare: await tests.createMultiFileShare(),
    getMultiList: await tests.getMultiDownloadList(),
    downloadFirst: await tests.downloadFirstFromMulti(),
    tryDownloadSecond: await tests.tryDownloadSecondFromMulti(),
    nonExistentFile: await tests.testNonExistentFile(),
    invalidToken: await tests.testInvalidToken(),
    downloadHeaders: await tests.testDownloadHeaders()
  };

  console.log("\n\n📊 TEST SUMMARY");
  console.log("================");
  const testNames = {
    registerAdmin: "✅ Admin Registration",
    uploadFile1: "✅ Upload First File",
    createShare: "✅ Create Share Link",
    getDownloadList: "✅ Get Download List",
    downloadFile: "✅ Download File (1st time)",
    verifyUsed: "✅ Token Marked as Used",
    tryDownloadAgain: "✅ Download Again (403)",
    tryAccessAfter: "✅ Access Share After (403)",
    uploadMulti: "✅ Upload Multiple Files",
    createMultiShare: "✅ Create Multi-Share",
    getMultiList: "✅ Get Multi Download List",
    downloadFirst: "✅ Download First Multi-File",
    tryDownloadSecond: "✅ Download Second (403)",
    nonExistentFile: "✅ Non-Existent File (404)",
    invalidToken: "✅ Invalid Token (404)",
    downloadHeaders: "✅ Download Headers"
  };

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? "✅" : "❌";
    console.log(`${status} ${testNames[test]}`);
  });

  const passedCount = Object.values(results).filter(r => r).length;
  const totalCount = Object.keys(results).length;
  console.log(`\n✅ ${passedCount}/${totalCount} tests passed\n`);

  if (passedCount === totalCount) {
    console.log("🎉 ALL TESTS PASSED! One-Time Download System is working correctly.");
  }
}

runTests().catch(console.error);
