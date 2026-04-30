const User = require('../models/User');
const AllowedRecipient = require('../models/AllowedRecipient');

// POST /api/users/create — admin-only. Creates a passwordless 'pending' user
// in the admin's organization. The user completes setup via /api/auth/set-password
// the first time they try to log in.
exports.createUser = async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: '❌ Please provide name and email' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const normalized = String(email).trim().toLowerCase();
    if (!emailRegex.test(normalized)) {
      return res.status(400).json({ message: '❌ Invalid email format' });
    }

    // Allowed-recipient policy (mirrors shareController.createShare): if the
    // org has configured any whitelist entries, the new user's email must
    // either be listed explicitly OR belong to a listed domain. An empty
    // whitelist means no restrictions — same rule as the share flow.
    const allowedEntries = await AllowedRecipient.find({ orgId: req.orgId });
    if (allowedEntries.length > 0) {
      const domain = normalized.split('@')[1];
      const exactEmailAllowed = allowedEntries.some(
        (e) => e.type === 'email' && e.value === normalized
      );
      const domainAllowed = allowedEntries.some(
        (e) => e.type === 'domain' && e.value === domain
      );
      if (!exactEmailAllowed && !domainAllowed) {
        return res.status(403).json({
          message: `❌ This domain (${domain}) is not allowed. Please add it in Settings before creating the user.`,
          blockedDomain: domain,
        });
      }
    }

    // User.email is globally unique in the current schema. Match the existing
    // constraint and reject if the email is already in use anywhere.
    const existing = await User.findOne({ email: normalized });
    if (existing) {
      return res.status(409).json({ message: '❌ A user with this email already exists' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalized,
      role: 'user',
      orgId: req.orgId,
      isPasswordSet: false,
      status: 'pending',
    });

    res.status(201).json({
      message: '✅ User created. They can log in with this email and will set a password on first login.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        isPasswordSet: user.isPasswordSet,
      },
    });
  } catch (err) {
    res.status(500).json({ message: '❌ Failed to create user', error: err.message });
  }
};
