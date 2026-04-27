// Test script to verify uploads and folder creation
const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function runTests() {
  try {
    console.log('🧪 Starting API Tests...\n');

    // Step 1: Register test user
    console.log('1️⃣  Registering test user...');
    const registerRes = await axios.post(`${API_URL}/auth/register`, {
      name: 'Test Admin',
      email: `testadmin-${Date.now()}@test.com`,
      password: 'password123',
      admin: true,  // Backend expects 'admin' boolean, not 'role'
    });
    
    const token = registerRes.data.token;
    const userId = registerRes.data.user._id;
    console.log(`✅ Registered: ${registerRes.data.user.email}\n`);

    // Setup auth header
    const headers = { Authorization: `Bearer ${token}` };

    // Step 2: Create a folder
    console.log('2️⃣  Creating test folder...');
    const folderRes = await axios.post(
      `${API_URL}/documents/folder`,
      { name: 'Test Folder', parentFolder: null },
      { headers }
    );
    
    const folderId = folderRes.data._id;
    console.log(`✅ Folder created: ${folderRes.data.name} (${folderId})\n`);

    // Step 3: Get documents list
    console.log('3️⃣  Fetching documents list...');
    const docsRes = await axios.get(`${API_URL}/documents`, { headers });
    console.log(`✅ Found ${docsRes.data.length} documents`);
    console.log('   Documents:', docsRes.data.map(d => `${d.type}: ${d.name}`).join('; '));
    console.log();

    // Step 4: Upload test file
    console.log('4️⃣  Uploading test file...');
    const FormData = require('form-data');
    const fs = require('fs');
    
    // Create a test file
    const testFilePath = '/tmp/test-upload.txt';
    fs.writeFileSync(testFilePath, 'This is a test file for upload\n');
    
    const form = new FormData();
    form.append('file', fs.createReadStream(testFilePath));
    form.append('parentFolder', folderId);
    
    const uploadRes = await axios.post(
      `${API_URL}/documents/upload`,
      form,
      {
        headers: {
          ...headers,
          ...form.getHeaders(),
        },
      }
    );
    
    const fileId = uploadRes.data._id;
    console.log(`✅ File uploaded: ${uploadRes.data.name} (${fileId})`);
    console.log(`   Size: ${uploadRes.data.fileSize} bytes`);
    console.log(`   Parent: ${uploadRes.data.parentFolder}\n`);

    // Step 5: Get folder contents
    console.log('5️⃣  Getting folder contents...');
    const folderContentsRes = await axios.get(
      `${API_URL}/documents/folder/${folderId}`,
      { headers }
    );
    
    console.log(`✅ Folder contains ${folderContentsRes.data.length} items:`);
    folderContentsRes.data.forEach(item => {
      console.log(`   - ${item.type}: ${item.name}`);
    });
    console.log();

    console.log('✅ All tests passed!\n');
    console.log('Summary:');
    console.log(`- User: ${registerRes.data.user.email}`);
    console.log(`- Folder: ${folderRes.data.name}`);
    console.log(`- File: ${uploadRes.data.name}`);

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

runTests();
