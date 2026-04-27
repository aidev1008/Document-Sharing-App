const Notification = require('../models/Notification');

/**
 * Create a notification safely — never throws.
 * If it fails, it logs a warning but does NOT break the calling flow.
 *
 * @param {Object} params
 * @param {string} params.userId   - Recipient user ID
 * @param {string} params.orgId    - Organization ID (multi-tenant isolation)
 * @param {string} params.type     - One of: FILE_DOWNLOADED, USER_JOINED, SHARE_CREATED
 * @param {string} params.message  - Human-readable message
 */
const createNotification = async ({ userId, orgId, type, message }) => {
  try {
    await Notification.create({ userId, orgId, type, message });
  } catch (err) {
    console.warn('⚠️ Failed to create notification:', err.message);
  }
};

module.exports = createNotification;
