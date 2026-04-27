const ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  EDITOR: 'editor',
  VIEWER: 'viewer',
};

// Role groups for common access patterns
ROLES.WRITE_ROLES = [ROLES.OWNER, ROLES.ADMIN, ROLES.EDITOR];
ROLES.ADMIN_ROLES = [ROLES.OWNER, ROLES.ADMIN];
ROLES.ALL_ROLES = [ROLES.OWNER, ROLES.ADMIN, ROLES.EDITOR, ROLES.VIEWER];

module.exports = ROLES;
