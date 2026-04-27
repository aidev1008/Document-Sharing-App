const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const Invitation = require('../models/Invitation');
const User = require('../models/User');
const Organization = require('../models/Organization');
const ROLES = require('../constants/roles');
const { sendShareEmail } = require('../config/mail');
const createNotification = require('../utils/createNotification');

// Send an invitation to join the organization
exports.createInvite = async (req, res) => {
  try {
    const { email, role } = req.body;

    if (!email) {
      return res.status(400).json({ message: '❌ Please provide an email' });
    }

    const allowedRoles = ['admin', 'editor', 'viewer'];
    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({ message: '❌ Invalid role. Allowed: admin, editor, viewer' });
    }

    // Check if user already exists in this org
    const existingUser = await User.findOne({ email: email.toLowerCase(), orgId: req.orgId });
    if (existingUser) {
      return res.status(400).json({ message: '❌ User already belongs to this organization' });
    }

    // Check for existing pending invitation
    const existingInvite = await Invitation.findOne({
      email: email.toLowerCase(),
      orgId: req.orgId,
      status: 'pending',
    });
    if (existingInvite) {
      return res.status(400).json({ message: '❌ Invitation already sent to this email' });
    }

    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await Invitation.create({
      email: email.toLowerCase(),
      orgId: req.orgId,
      role: role || 'viewer',
      token,
      invitedBy: req.user._id,
      expiresAt,
    });

    const org = await Organization.findById(req.orgId);
    const inviteLink = `${process.env.CLIENT_URL || 'http://localhost:3000'}/accept-invite/${token}`;

    // Attempt to send email (non-blocking — invitation is created regardless)
    try {
      await sendShareEmail(
        email,
        inviteLink,
        [`You've been invited to join "${org.name}" as ${role || 'viewer'}`],
        expiresAt
      );
    } catch (emailErr) {
      console.warn('Could not send invite email:', emailErr.message);
    }

    res.status(201).json({
      message: '✅ Invitation sent successfully',
      data: {
        inviteId: invitation._id,
        email: invitation.email,
        role: invitation.role,
        inviteLink,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to create invitation', error: error.message });
  }
};

// Accept an invitation — public endpoint (no auth required)
exports.acceptInvite = async (req, res) => {
  try {
    const { token } = req.params;
    const { name, password } = req.body;

    if (!name || !password) {
      return res.status(400).json({ message: '❌ Please provide name and password' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: '❌ Password must be at least 6 characters' });
    }

    const invitation = await Invitation.findOne({ token, status: 'pending' });
    if (!invitation) {
      return res.status(404).json({ message: '❌ Invalid or expired invitation' });
    }

    if (new Date(invitation.expiresAt) < new Date()) {
      invitation.status = 'expired';
      await invitation.save();
      return res.status(410).json({ message: '❌ Invitation has expired' });
    }

    // Check if email is already registered globally
    const existingUser = await User.findOne({ email: invitation.email });
    if (existingUser) {
      return res.status(400).json({ message: '❌ This email is already registered. Please log in instead.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: invitation.email,
      password: hashedPassword,
      role: invitation.role,
      orgId: invitation.orgId,
    });

    // Mark invitation as accepted
    invitation.status = 'accepted';
    await invitation.save();

    const jwt = require('jsonwebtoken');
    const jwtToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE,
    });

    const org = await Organization.findById(invitation.orgId);

    // Notify org owner (and admins) that a new user joined
    const orgLeaders = await User.find({
      orgId: invitation.orgId,
      role: { $in: ROLES.ADMIN_ROLES },
    }).select('_id');

    for (const leader of orgLeaders) {
      createNotification({
        userId: leader._id,
        orgId: invitation.orgId,
        type: 'USER_JOINED',
        message: `${name} joined your organization as ${invitation.role}`,
      });
    }

    res.status(201).json({
      message: '✅ Invitation accepted. Welcome!',
      token: jwtToken,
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
    res.status(500).json({ message: '❌ Failed to accept invitation', error: error.message });
  }
};

// List pending invitations for this org
exports.getInvitations = async (req, res) => {
  try {
    const invitations = await Invitation.find({ orgId: req.orgId })
      .populate('invitedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      message: '✅ Invitations retrieved',
      count: invitations.length,
      data: invitations.map((inv) => ({
        _id: inv._id,
        email: inv.email,
        role: inv.role,
        token: inv.token,
        status: inv.status,
        invitedBy: inv.invitedBy ? inv.invitedBy.name : 'Unknown',
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to retrieve invitations', error: error.message });
  }
};

// List all members of the organization (from User collection)
exports.getMembers = async (req, res) => {
  try {
    const members = await User.find({ orgId: req.orgId })
      .select('name email role createdAt')
      .sort({ createdAt: 1 });

    res.json({
      message: '✅ Members retrieved',
      count: members.length,
      data: members.map((m) => ({
        _id: m._id,
        name: m.name,
        email: m.email,
        role: m.role,
        joinedAt: m.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to retrieve members', error: error.message });
  }
};

// Revoke a pending invitation
exports.revokeInvite = async (req, res) => {
  try {
    const { inviteId } = req.params;

    const invitation = await Invitation.findOne({ _id: inviteId, orgId: req.orgId, status: 'pending' });
    if (!invitation) {
      return res.status(404).json({ message: '❌ Pending invitation not found' });
    }

    await Invitation.findByIdAndDelete(inviteId);

    res.json({ message: '✅ Invitation revoked successfully' });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to revoke invitation', error: error.message });
  }
};
