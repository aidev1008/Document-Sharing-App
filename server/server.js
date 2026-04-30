require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const testRoutes = require('./routes/testRoutes');
const authRoutes = require('./routes/authRoutes');
const protectedRoutes = require('./routes/protectedRoutes');
const documentRoutes = require('./routes/documentRoutes');
const shareRoutes = require('./routes/shareRoutes');
const guestRoutes = require('./routes/guestRoutes');
const downloadRoutes = require('./routes/downloadRoutes');
const inviteRoutes = require('./routes/inviteRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const allowedRecipientRoutes = require('./routes/allowedRecipientRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic test route
app.get('/api/health', (req, res) => {
  res.json({ message: '✅ Server is running' });
});

// Auth routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api', protectedRoutes);

// Document routes
app.use('/api', documentRoutes);

// Share routes
app.use('/api', shareRoutes);

// Invite routes
app.use('/api', inviteRoutes);

// Dashboard / analytics routes
app.use('/api', dashboardRoutes);

// Notification routes
app.use('/api', notificationRoutes);

// Allowed recipient routes
app.use('/api', allowedRecipientRoutes);

// Admin user-management routes
app.use('/api', userRoutes);

// Guest routes (public)
app.use('/api', guestRoutes);

// Download routes (public)
app.use('/api', downloadRoutes);

// Test routes
app.use('/api', testRoutes);

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
