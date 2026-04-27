const axios = require("axios");

const BASE_URL = "http://localhost:5000/api";
let adminToken = null;
let projectsFolderId = null;
let budgetFolderId = null;
let userToken = null;

const tests = {
  async loginAdmin() {
    console.log("\n📝 TEST 2: Login as Admin User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/login`, {
        email: "admin@example.com",
        password: "Password123"
      });
      adminToken = response.data.token;
      console.log("✅ Admin logged in successfully");
      console.log(`   Token: ${adminToken.substring(0, 20)}...`);
      return true;
    } catch (error) {
      console.error("❌ Failed to login admin:", error.response?.data || error.message);
      return false;
    }
  },

  async createRootFolder() {
    console.log("\n📁 TEST 3: Create Root-Level Folder 'Projects'");
    try {
      const response = await axios.post(
        `${BASE_URL}/documents/folder`,
        { name: "Projects" },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      projectsFolderId = response.data.data.id;
      console.log("✅ Root folder 'Projects' created successfully");
      console.log(`   Folder ID: ${projectsFolderId}`);
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to create Projects folder:", error.response?.data || error.message);
      return false;
    }
  },

  async create2026BudgetFolder() {
    console.log("\n📁 TEST 4: Create Nested Folder '2026 Budget'");
    try {
      const response = await axios.post(
        `${BASE_URL}/documents/folder`,
        { name: "2026 Budget", parentFolderId: projectsFolderId },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      budgetFolderId = response.data.data.id;
      console.log("✅ Nested folder '2026 Budget' created successfully");
      console.log(`   Folder ID: ${budgetFolderId}`);
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to create 2026 Budget folder:", error.response?.data || error.message);
      return false;
    }
  },

  async createFinancialReportsFolder() {
    console.log("\n📁 TEST 5: Create Nested Folder 'Financial Reports'");
    try {
      const response = await axios.post(
        `${BASE_URL}/documents/folder`,
        { name: "Financial Reports", parentFolderId: projectsFolderId },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("✅ Nested folder 'Financial Reports' created successfully");
      console.log(`   Folder ID: ${response.data.data.id}`);
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to create Financial Reports folder:", error.response?.data || error.message);
      return false;
    }
  },

  async getRootDocuments() {
    console.log("\n📋 TEST 6: Get Root-Level Documents");
    try {
      const response = await axios.get(
        `${BASE_URL}/documents`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("✅ Root-level documents retrieved successfully");
      console.log(`   Count: ${response.data.data.length}`);
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to get root documents:", error.response?.data || error.message);
      return false;
    }
  },

  async getProjectsContents() {
    console.log("\n📂 TEST 7: Get Contents of 'Projects' Folder");
    try {
      const response = await axios.get(
        `${BASE_URL}/documents/folder/${projectsFolderId}`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      console.log("✅ Projects folder contents retrieved successfully");
      console.log(`   Count: ${response.data.data.length}`);
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to get Projects contents:", error.response?.data || error.message);
      return false;
    }
  },

  async registerNormalUser() {
    console.log("\n👤 TEST 11: Register Normal User");
    try {
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        name: "Normal User Test",
        email: "normaltest@folder.com",
        password: "Password123",
        admin: false
      });
      userToken = response.data.token;
      console.log("✅ Normal user registered successfully");
      console.log(`   Token: ${userToken.substring(0, 20)}...`);
      return true;
    } catch (error) {
      console.error("❌ Failed to register normal user:", error.response?.data || error.message);
      return false;
    }
  },

  async testNormalUserCreateFolder() {
    console.log("\n❌ TEST 12: Try Creating Folder as Normal User (should fail)");
    try {
      const response = await axios.post(
        `${BASE_URL}/documents/folder`,
        { name: "Unauthorized Folder" },
        { headers: { Authorization: `Bearer ${userToken}` } }
      );
      console.log("❌ ERROR: Normal user was able to create folder (should have been blocked)");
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

  async seedTestData() {
    console.log("\n🌱 TEST: Seed Test Data");
    try {
      const response = await axios.post(`${BASE_URL}/test/create-data`);
      console.log("✅ Test data seeded successfully");
      console.log(JSON.stringify(response.data, null, 2));
      return true;
    } catch (error) {
      console.error("❌ Failed to seed test data:", error.response?.data || error.message);
      return false;
    }
  }
};

async function runTests() {
  console.log("🧪 DOCUMENTS-SHARE-APP API TEST SUITE");
  console.log("=====================================");

  // Seed data first
  console.log("\n🌱 Seeding test data...");
  await tests.seedTestData();

  const results = {
    adminLogin: await tests.loginAdmin(),
    rootFolder: await tests.createRootFolder(),
    budgetFolder: await tests.create2026BudgetFolder(),
    financialFolder: await tests.createFinancialReportsFolder(),
    rootDocs: await tests.getRootDocuments(),
    projectsContents: await tests.getProjectsContents(),
    normalUser: await tests.registerNormalUser(),
    normalUserFolder: await tests.testNormalUserCreateFolder()
  };

  console.log("\n\n📊 TEST SUMMARY");
  console.log("================");
  Object.entries(results).forEach(([test, passed]) => {
    console.log(`${passed ? "✅" : "❌"} ${test}`);
  });

  const passedCount = Object.values(results).filter(r => r).length;
  console.log(`\n${passedCount}/${Object.keys(results).length} tests passed`);
}

runTests().catch(console.error);
