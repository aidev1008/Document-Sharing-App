const axios = require("axios");

async function seedDatabase() {
  try {
    console.log("🌱 Seeding database...");
    
    // POST to create test data
    const createResponse = await axios.post(
      "http://localhost:5000/api/test/create-data"
    );

    console.log("✅ Seed Data Created:");
    console.log(JSON.stringify(createResponse.data, null, 2));

    // GET to verify data was saved
    const getUsersResponse = await axios.get(
      "http://localhost:5000/api/test/users"
    );

    console.log("\n✅ Verified Data in MongoDB:");
    console.log(JSON.stringify(getUsersResponse.data, null, 2));
  } catch (error) {
    console.error("❌ Error seeding database:");

    if (error.response) {
      console.error(error.response.data);
    } else {
      console.error(error.message);
    }
  }
}

seedDatabase();