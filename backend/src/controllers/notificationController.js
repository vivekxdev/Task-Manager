import Notification from '../models/Notification.js';
import User from '../models/User.js';

const DEFAULT_PREFERENCES = {
  inApp: true,
  taskAssigned: true,
  taskComments: true,
  taskStatusChanges: true,
  invitations: true
};

const ALLOWED_PREF_KEYS = Object.keys(DEFAULT_PREFERENCES);

export const listNotifications = async (req, res, next) => {
  try {
    const query = { user: req.user._id };
    if (req.query.unreadOnly === 'true') {
      query.read = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ user: req.user._id, read: false })
    ]);

    return res.status(200).json({
      success: true,
      unreadCount,
      data: notifications.map((n) => ({
        id: n._id.toString(),
        workspace: n.workspace?.toString() || null,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        read: n.read,
        createdAt: n.createdAt
      }))
    });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { read: true },
      { returnDocument: 'after' }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    return res.status(200).json({
      success: true,
      data: { id: notification._id.toString(), read: true }
    });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
    return res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    return next(error);
  }
};

export const getNotificationPreferences = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('notificationPreferences');
    return res.status(200).json({
      success: true,
      data: { ...DEFAULT_PREFERENCES, ...(user?.notificationPreferences?.toObject?.() || user?.notificationPreferences || {}) }
    });
  } catch (error) {
    return next(error);
  }
};

export const updateNotificationPreferences = async (req, res, next) => {
  try {
    const updates = {};
    for (const key of ALLOWED_PREF_KEYS) {
      if (typeof req.body[key] === 'boolean') {
        updates[`notificationPreferences.${key}`] = req.body[key];
      }
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one valid boolean notification preference'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: 'after' }
    ).select('notificationPreferences');

    return res.status(200).json({
      success: true,
      data: { ...DEFAULT_PREFERENCES, ...(user?.notificationPreferences?.toObject?.() || user?.notificationPreferences || {}) }
    });
  } catch (error) {
    return next(error);
  }
};
