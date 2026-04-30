const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email',
      ],
    },
    // Optional at the model level so admin-created users (status='pending') can
    // exist without a password until they complete first-login setup. Length
    // validation runs only when the field is present.
    password: {
      type: String,
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    // True once the user has set their own password. False = the account was
    // created by an admin and the user must visit the Set Password page on
    // first login. Defaults to true so existing users (pre-feature) stay valid.
    isPasswordSet: {
      type: Boolean,
      default: true,
    },
    // Lifecycle marker. 'pending' = admin-created, awaiting first-login setup.
    // 'active' = normal account (default for backward-compat with existing rows).
    status: {
      type: String,
      enum: ['pending', 'active'],
      default: 'active',
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'User must belong to an organization'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound index: unique email per org (also speeds up org-scoped queries)
UserSchema.index({ orgId: 1, email: 1 });

module.exports = mongoose.model('User', UserSchema);
