// Phase 6+7: simplified two-role model.
//   - admin: configures allowed-recipient whitelist, manages team invitations.
//   - user:  uploads, deletes, shares own files; sees Shared With Me.
// Ownership-based access enforced inside controllers; role gates only protect
// admin-only routes (allowed-recipients, invitations, members lists).
const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
};

ROLES.ALL_ROLES   = [ROLES.USER, ROLES.ADMIN];
ROLES.WRITE_ROLES = ROLES.ALL_ROLES;
ROLES.ADMIN_ROLES = [ROLES.ADMIN];

// Backward-compat shim for accounts created under the legacy 4-role schema
// that haven't been migrated yet (owner / editor / viewer). Lets the system
// keep functioning without requiring an upfront DB migration.
//   owner               -> admin
//   editor / viewer     -> user
//   anything else known -> returned as-is
const LEGACY_ROLE_MAP = { owner: ROLES.ADMIN, editor: ROLES.USER, viewer: ROLES.USER };
ROLES.normalizeRole = (role) => LEGACY_ROLE_MAP[role] || role;

module.exports = ROLES;
