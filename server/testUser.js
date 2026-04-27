const axios = require("axios");

async function testRegister() {
  try {
    const response = await axios.post(
      "http://localhost:5000/api/auth/register",
      {
        name: "Admin user",
        email: "newadmin@test.com",
        password: "Password123",
        admin: true
      },
      {
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    console.log("Registration successful:");
    console.log(response.data);
  } catch (error) {
    console.error("Registration failed:");

    if (error.response) {
      console.error(error.response.data);
    } else {
      console.error(error.message);
    }
  }
}

testRegister();

// const axios = require("axios");

// async function testLogin() {
//   try {
//     const response = await axios.post(
//       "http://localhost:5000/api/auth/login",
//       {
//         email: "admin@test.com",
//         password: "WrongPassword"
//       },
//       {
//         headers: {
//           "Content-Type": "application/json"
//         }
//       }
//     );

//     console.log("Login successful:");
//     console.log(response.data);

//   } catch (error) {
//     console.error("Login failed:");

//     if (error.response) {
//       console.error(error.response.data);
//     } else {
//       console.error(error.message);
//     }
//   }
// }

// testLogin();