const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Notification = require('../models/Notification');
const authorize = require('../middlewares/authorize');
const { User } = require('../models/userModel');

router.use(authorize);

const buildNotificationScope = async (userId) => {
  const user = await User.findById(userId).select('role isAdmin');
  const orConditions = [{ recipient: userId }];

  if (user?.isAdmin || user?.role === 'admin') {
    orConditions.push({ recipientRole: 'admin' }, { recipientRole: 'all' });
  } else if (user?.role === 'provider') {
    orConditions.push({ recipientRole: 'provider', recipient: null });
  }

  return { $or: orConditions };
};

// Get my notifications
router.get('/', async (req, res) => {
  try {
    const query = await buildNotificationScope(req.userId);

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      ...query,
      read: false
    });

    return res.json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({ success: false, message: 'Failed to load notifications' });
  }
});

// Mark one notification as read (scoped to the caller)
router.put('/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    }
    const scope = await buildNotificationScope(req.userId);
    const notification = await Notification.findOneAndUpdate(
      { _id: id, ...scope },
      { read: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    return res.json({ success: true, notification });
  } catch (error) {
    console.error('Error updating notification:', error);
    return res.status(500).json({ success: false, message: 'Failed to update notification' });
  }
});

// Mark all notifications as read (scoped to the caller)
router.put('/mark-all-read', async (req, res) => {
  try {
    const query = await buildNotificationScope(req.userId);
    await Notification.updateMany(query, { read: true });
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking notifications read:', error);
    return res.status(500).json({ success: false, message: 'Failed to update notifications' });
  }
});

module.exports = router;
