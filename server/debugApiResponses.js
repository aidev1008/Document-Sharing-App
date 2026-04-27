// Debug script to see actual API responses
const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function runTests() {
  try {
    console.log('🧪 Debugging API Responses...\n');

    // Step 1: Register test user
    console.log('1️⃣  Registering test user...');
    const registerRes = await axios.post(`${API_URL}/auth/register`, {
      name: 'Test Admin',
      email: `testadmin-${Date.now()}@test.com`,
      password: 'password123',
      admin: true,
    });
    
    console.log('Register Response:');
    console.log(JSON.stringify(registerRes.data, null, 2));
    
    const token = registerRes.data.token;
    const headers = { Authorization: `Bearer ${token}` };
    console.log('\n');

    // Step 2: Create a folder (check response)
    console.log('2️⃣  Creating test folder...');
    const folderRes = await axios.post(
      `${API_URL}/documents/folder`,
      { name: 'Test Folder', parentFolder: null },
      { headers }
    );
    
    console.log('Folder Response:');
    console.log(JSON.stringify(folderRes.data, null, 2));
    console.log('\n');

    // Step 3: Get documents list (check response)
    console.log('3️⃣  Fetching documents list...');
    const docsRes = await axios.get(`${API_URL}/documents`, { headers });
    console.log('Full documents response:');
    console.log(JSON.stringify(docsRes.data, null, 2));
    console.log('\nResponse type:', typeof docsRes.data);
    console.log('Is array?', Array.isArray(docsRes.data));

  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

runTests();
