const AllowedRecipient = require('../models/AllowedRecipient');

// POST /api/allowed-recipients — add domain or email
exports.addAllowedRecipient = async (req, res) => {
  try {
    const { type, value } = req.body;

    if (!type || !['domain', 'email'].includes(type)) {
      return res.status(400).json({ message: '❌ Type must be "domain" or "email"' });
    }

    if (!value || !value.trim()) {
      return res.status(400).json({ message: '❌ Please provide a value' });
    }

    const normalized = value.trim().toLowerCase();

    // Basic validation
    if (type === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(normalized)) {
        return res.status(400).json({ message: '❌ Invalid email format' });
      }
    }

    if (type === 'domain') {
      // Strip leading @ if user types "@abc.com"
      const domain = normalized.replace(/^@/, '');
      const domainRegex = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z]{2,})+$/;
      if (!domainRegex.test(domain)) {
        return res.status(400).json({ message: '❌ Invalid domain format' });
      }

      const entry = await AllowedRecipient.create({
        orgId: req.orgId,
        type,
        value: domain,
        createdBy: req.user._id,
      });

      return res.status(201).json({
        message: '✅ Allowed domain added',
        data: { _id: entry._id, type: entry.type, value: entry.value, createdAt: entry.createdAt },
      });
    }

    const entry = await AllowedRecipient.create({
      orgId: req.orgId,
      type,
      value: normalized,
      createdBy: req.user._id,
    });

    res.status(201).json({
      message: '✅ Allowed email added',
      data: { _id: entry._id, type: entry.type, value: entry.value, createdAt: entry.createdAt },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: '❌ This entry already exists for your organization' });
    }
    res.status(500).json({ message: '❌ Failed to add allowed recipient', error: error.message });
  }
};

// GET /api/allowed-recipients — list all for org
exports.getAllowedRecipients = async (req, res) => {
  try {
    const entries = await AllowedRecipient.find({ orgId: req.orgId })
      .sort({ type: 1, value: 1 });

    res.json({
      message: '✅ Allowed recipients retrieved',
      count: entries.length,
      data: entries.map((e) => ({
        _id: e._id,
        type: e.type,
        value: e.value,
        createdAt: e.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to load allowed recipients', error: error.message });
  }
};

// DELETE /api/allowed-recipients/:id — remove entry
exports.deleteAllowedRecipient = async (req, res) => {
  try {
    const entry = await AllowedRecipient.findOne({
      _id: req.params.id,
      orgId: req.orgId,
    });

    if (!entry) {
      return res.status(404).json({ message: '❌ Entry not found' });
    }

    await AllowedRecipient.findByIdAndDelete(req.params.id);

    res.json({ message: '✅ Entry removed successfully' });
  } catch (error) {
    res.status(500).json({ message: '❌ Failed to delete entry', error: error.message });
  }
};
