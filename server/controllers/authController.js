const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Organization = require('../models/Organization');
const ROLES = require('../constants/roles');

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

// Register new user — creates a new organization and assigns user as admin
// (Phase 6: 'owner' role retired; org creators get 'admin').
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
        role: 'admin',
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

// Check if a user exists by email (public endpoint).
// Also reports whether the account is admin-created and still awaiting first-
// login activation, so the Login page can switch to a "Set Password" CTA
// proactively instead of waiting for a failed sign-in.
exports.checkUser = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: '❌ Email is required' });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    res.json({
      exists: !!user,
      requiresPasswordSetup: !!user && !user.isPasswordSet,
    });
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

    // Create user in the share's organization (Phase 6: simple 'user' role).
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'user',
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

// Set the initial password for an admin-created (status='pending') account.
// Only succeeds when isPasswordSet is still false — this prevents an attacker
// from using this endpoint to overwrite a real user's password.
exports.setPassword = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: '❌ Please provide email and password' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: '❌ Password must be at least 6 characters' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: '❌ Account not found' });
    }
    if (user.isPasswordSet) {
      return res.status(400).json({
        message: '❌ Password is already set for this account. Please log in.',
      });
    }

    user.password = await bcrypt.hash(password, 10);
    user.isPasswordSet = true;
    user.status = 'active';
    await user.save();

    const org = await Organization.findById(user.orgId);
    const token = generateToken(user._id);

    res.json({
      message: '✅ Password set — your account is now active',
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
  } catch (err) {
    res.status(500).json({ message: '❌ Failed to set password', error: err.message });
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

    // Admin-created accounts arrive here without a password set. Tell the
    // client to redirect to the Set Password flow instead of returning 401,
    // which would be misleading. We deliberately return 200 so the existing
    // 401 interceptor on the frontend doesn't blow away the user's input.
    if (!user.isPasswordSet || !user.password) {
      return res.json({
        message: '🔐 Please set your password to activate your account',
        requiresPasswordSetup: true,
        email: user.email,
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
        // Normalize legacy roles so the client always caches 'admin' / 'user'.
        role: ROLES.normalizeRole(user.role),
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
