const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

async function testUpload() {
  try {
    const form = new FormData();

    form.append("file", fs.createReadStream("./test_file.txt"));

    const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5YjNkZDc3ZjljYWExMDJiZDA4M2RmZSIsImlhdCI6MTc3MzM5NTMxOSwiZXhwIjoxNzc0MDAwMTE5fQ.mNhckFsg3LfbY_V6hH_MqLmhLkxvZae98EysdWCbJcM"; // paste your admin JWT here

    const response = await axios.post(
      "http://localhost:5000/api/documents/upload",
      form,
      {
        headers: {
          ...form.getHeaders(),
          Authorization: `Bearer ${token}`
        }
      }
    );

    console.log("Upload successful:");
    console.log(response.data);

  } catch (error) {
    console.error("Upload failed:");

    if (error.response) {
      console.error(error.response.data);
    } else {
      console.error(error.message);
    }
  }
}

testUpload();