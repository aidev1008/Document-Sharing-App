/**
 * Phase 6 — One-time role migration.
 *
 * Collapses the legacy 4-role model (owner / admin / editor / viewer)
 * into the new 2-role model (admin / user):
 *   owner  -> admin
 *   editor -> user
 *   viewer -> user
 *
 * Idempotent: re-running has no effect once all rows are normalized.
 *
 * Usage:  node scripts/migrate-roles.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Invitation = require('../models/Invitation');

(async () => {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) {
      console.error('No MongoDB URI in env (MONGODB_URI or MONGO_URI).');
      process.exit(1);
    }
    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    const ownerToAdmin  = await User.updateMany({ role: 'owner' },  { $set: { role: 'admin' } });
    const editorToUser  = await User.updateMany({ role: 'editor' }, { $set: { role: 'user' } });
    const viewerToUser  = await User.updateMany({ role: 'viewer' }, { $set: { role: 'user' } });

    const invOwner  = await Invitation.updateMany({ role: 'owner' },  { $set: { role: 'admin' } });
    const invEditor = await Invitation.updateMany({ role: 'editor' }, { $set: { role: 'user' } });
    const invViewer = await Invitation.updateMany({ role: 'viewer' }, { $set: { role: 'user' } });

    console.log('Users:');
    console.log(`  owner -> admin: ${ownerToAdmin.modifiedCount}`);
    console.log(`  editor -> user: ${editorToUser.modifiedCount}`);
    console.log(`  viewer -> user: ${viewerToUser.modifiedCount}`);
    console.log('Invitations:');
    console.log(`  owner -> admin: ${invOwner.modifiedCount}`);
    console.log(`  editor -> user: ${invEditor.modifiedCount}`);
    console.log(`  viewer -> user: ${invViewer.modifiedCount}`);

    await mongoose.disconnect();
    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
})();
