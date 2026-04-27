const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Organization = require('../models/Organization');

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

// Register new user — creates a new organization and assigns user as owner
exports.register = async (req, res) => {
  try {
    const { name, email, password, organizationName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: '❌ Please provide name, email, and password',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        message: '❌ Email already registered',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Pre-generate IDs so both docs can reference each other in one pass
    const orgIdGen = new mongoose.Types.ObjectId();
    const userIdGen = new mongoose.Types.ObjectId();

    const orgName = organizationName || `${name}'s Workspace`;

    // Create organization and user together
    const [org, user] = await Promise.all([
      Organization.create({
        _id: orgIdGen,
        name: orgName,
        owner: userIdGen,
      }),
      User.create({
        _id: userIdGen,
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role: 'owner',
        orgId: orgIdGen,
      }),
    ]);

    const token = generateToken(user._id);

    res.status(201).json({
      message: '✅ User registered successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        orgId: user.orgId,
        organizationName: org.name,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: '❌ Registration failed',
      error: error.message,
    });
  }
};

// Check if a user exists by email (public endpoint)
exports.checkUser = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: '❌ Email is required' });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    res.json({ exists: !!user });
  } catch (error) {
    res.status(500).json({ message: '❌ Check failed', error: error.message });
  }
};

// Register a guest user into a share's organization (public endpoint)
exports.guestRegister = async (req, res) => {
  try {
    const { name, email, password, shareToken } = req.body;

    if (!name || !email || !password || !shareToken) {
      return res.status(400).json({ message: '❌ Please provide name, email, password, and share token' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: '❌ Password must be at least 6 characters' });
    }

    const Share = require('../models/Share');
    const share = await Share.findOne({ token: shareToken });
    if (!share) {
      return res.status(404).json({ message: '❌ Invalid share link' });
    }

    // Ensure email is in the allowed recipient list
    const normalizedEmail = email.toLowerCase();
    const isAllowed = share.sharedWithEmails.some(
      (e) => e.toLowerCase() === normalizedEmail
    );
    if (!isAllowed) {
      return res.status(403).json({ message: '❌ This email is not authorized to access this share' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: '❌ Email already registered. Please sign in instead.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user as viewer in the share's organization
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'viewer',
      orgId: share.orgId,
    });

    const org = await Organization.findById(share.orgId);
    const token = generateToken(user._id);

    res.status(201).json({
      message: '✅ Account created successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        orgId: user.orgId,
        organizationName: org ? org.name : null,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Registration failed', error: error.message });
  }
};

// Login user
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: '❌ Please provide email and password',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+password'
    );
    if (!user) {
      return res.status(401).json({
        message: '❌ Invalid credentials',
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        message: '❌ Invalid credentials',
      });
    }

    // Fetch organization name for response
    const org = await Organization.findById(user.orgId);

    const token = generateToken(user._id);

    res.json({
      message: '✅ Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        orgId: user.orgId,
        organizationName: org ? org.name : null,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: '❌ Login failed',
      error: error.message,
    });
  }
};
