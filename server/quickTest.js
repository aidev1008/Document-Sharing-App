const axios = require('axios');

async function test() {
  try {
    const reg = await axios.post('http://localhost:5000/api/auth/register', {
      name: 'Folder Test User',
      email: `foldertest-${Date.now()}@test.com`,
      password: 'password123',
      admin: true,
    });
    
    const token = reg.data.token;
    const headers = { Authorization: `Bearer ${token}` };
    
    // Create folder
    console.log('Creating folder...');
    const folderRes = await axios.post('http://localhost:5000/api/documents/folder', {
      name: 'My Test Folder',
      parentFolder: null,
    }, { headers });
    console.log('✅ Folder created:', folderRes.data.data.name);
    
    // Get documents
    const res = await axios.get('http://localhost:5000/api/documents', { headers });
    
    const folders = res.data.data.filter(d => d.type === 'folder');
    console.log('\n✅ Found folders in API response:');
    folders.forEach(f => console.log(`  - ${f.name}`));
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
  }
}

test();
