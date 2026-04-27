const axios = require("axios");

async function testProfile() {
  try {

    const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5YjNkZDc3ZjljYWExMDJiZDA4M2RmZSIsImlhdCI6MTc3MzM5NTMxOSwiZXhwIjoxNzc0MDAwMTE5fQ.mNhckFsg3LfbY_V6hH_MqLmhLkxvZae98EysdWCbJcM"; // paste JWT token here if required

    const response = await axios.get(
      "http://localhost:5000/api/profile",
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    console.log("Profile API Response:");
    console.log(response.data);

  } catch (error) {

    console.error("Error calling profile API:");

    if (error.response) {
      console.error(error.response.data);
    } else {
      console.error(error.message);
    }

  }
}

testProfile();