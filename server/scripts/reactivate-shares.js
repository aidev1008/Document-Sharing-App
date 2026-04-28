/**
 * One-time fix: re-activate shares that were silently deactivated by the
 * old guestDownload bug.
 *
 * The old code flipped `isActive: false` whenever the guest one-time-link
 * counter was exhausted, which also hid the share from the in-app viewer's
 * listing. The bug is now patched in downloadController.js, but any share
 * already in this state needs to be revived.
 *
 * The query targets shares with BOTH { isActive: false, used: true } —
 * that combination is exclusively the auto-deactivation footprint.
 *
 * Usage:  node scripts/reactivate-shares.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Share = require('../models/Share');

(async () => {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) {
      console.error('No MONGODB_URI / MONGO_URI in server/.env');
      process.exit(1);
    }

    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    const filter = { isActive: false, used: true };
    const matchCount = await Share.countDocuments(filter);
    console.log(`Found ${matchCount} share(s) to reactivate.`);

    if (matchCount === 0) {
      console.log('Nothing to do.');
      await mongoose.disconnect();
      process.exit(0);
    }

    // Show a preview before mutating
    const preview = await Share.find(filter)
      .select('_id orgId sharedWithEmails fileIds expiresAt')
      .limit(5);
    console.log('\nPreview (up to 5):');
    preview.forEach((s, i) => {
      console.log(
        `  [${i}] _id=${s._id}  orgId=${s.orgId}  emails=${JSON.stringify(s.sharedWithEmails)}  fileIds=${s.fileIds.length}  expiresAt=${s.expiresAt.toISOString()}`
      );
    });

    const result = await Share.updateMany(filter, { $set: { isActive: true } });
    console.log(`\nReactivated ${result.modifiedCount} share(s).`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Reactivation failed:', err);
    process.exit(1);
  }
})();
