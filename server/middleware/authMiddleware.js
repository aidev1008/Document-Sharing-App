const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ROLES = require('../constants/roles');

// Verify JWT, attach user and orgId to request
exports.protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        message: 'Access denied: authentication required',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(404).json({
        message: 'Access denied: user not found',
      });
    }

    // Translate legacy roles ('owner' / 'editor' / 'viewer') in-memory so
    // authorize() and downstream code only ever sees 'admin' / 'user'. The DB
    // value is untouched — run scripts/migrate-roles.js to normalize it.
    user.role = ROLES.normalizeRole(user.role);

    // Attach user and orgId to request for downstream use
    req.user = user;
    req.orgId = user.orgId;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Access denied: invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Access denied: token expired' });
    }
    res.status(500).json({
      message: 'Access denied: authentication failed',
    });
  }
};

// Reusable role-based access control middleware
// Usage: authorize(ROLES.ADMIN) or authorize(...ROLES.ALL_ROLES)
exports.authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Access denied: authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied: insufficient permissions',
      });
    }

    next();
  };
};
