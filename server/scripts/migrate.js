/**
 * One-time migration script
 * Upgrades existing data to the multi-tenant + new RBAC system.
 *
 * What it does:
 * 1. For each user without an orgId:
 *    - Creates an Organization
 *    - Sets user as 'owner' with orgId
 * 2. Assigns orgId to all Documents and Shares based on their creator's org
 *
 * Usage:  node scripts/migrate.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Document = require('../models/Document');
const Share = require('../models/Share');

const migrate = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Step 1: Find users without orgId
    const usersWithoutOrg = await User.find({
      $or: [{ orgId: { $exists: false } }, { orgId: null }],
    });

    if (usersWithoutOrg.length === 0) {
      console.log('No users need migration. All users already have orgId.');
      process.exit(0);
    }

    console.log(`Found ${usersWithoutOrg.length} user(s) to migrate.\n`);

    for (const user of usersWithoutOrg) {
      console.log(`Migrating user: ${user.name} (${user.email})`);

      // Create an organization for this user
      const org = await Organization.create({
        name: `${user.name}'s Workspace`,
        owner: user._id,
      });

      // Update user: set orgId and map old role -> new role
      const newRole = user.role === 'admin' ? 'owner' : 'viewer';
      await User.updateOne(
        { _id: user._id },
        { $set: { orgId: org._id, role: newRole } }
      );
      console.log(`  -> Created org "${org.name}", role: ${user.role} -> ${newRole}`);

      // Update all documents uploaded by this user
      const docResult = await Document.updateMany(
        { uploadedBy: user._id, $or: [{ orgId: { $exists: false } }, { orgId: null }] },
        { $set: { orgId: org._id } }
      );
      console.log(`  -> Updated ${docResult.modifiedCount} document(s)`);

      // Update all shares created by this user
      const shareResult = await Share.updateMany(
        { createdBy: user._id, $or: [{ orgId: { $exists: false } }, { orgId: null }] },
        { $set: { orgId: org._id } }
      );
      console.log(`  -> Updated ${shareResult.modifiedCount} share(s)\n`);
    }

    console.log('Migration complete!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  }
};

migrate();
