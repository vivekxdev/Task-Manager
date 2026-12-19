import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitUserEvent } from '../realtime/socketServer.js';

const PREF_KEY_BY_TYPE = {
  task_assigned: 'taskAssigned',
  comment_added: 'taskComments',
  task_updated: 'taskStatusChanges',
  invitation_received: 'invitations',
  project_updated: 'taskStatusChanges'
};

export const createNotification = async ({
  userId,
  workspaceId = null,
  type,
  title,
  message,
  link = '/dashboard'
}) => {
  try {
    if (!userId) return null;
    const recipient = await User.findById(userId).select('notificationPreferences');
    if (!recipient) return null;

    const prefs = recipient.notificationPreferences || {};
    if (prefs.inApp === false) return null;
    const typePrefKey = PREF_KEY_BY_TYPE[type];
    if (typePrefKey && prefs[typePrefKey] === false) return null;

    const notification = await Notification.create({
      user: userId,
      workspace: workspaceId,
      type,
      title: String(title).slice(0, 120),
      message: String(message).slice(0, 500),
      link: String(link).slice(0, 200)
    });

    emitUserEvent(userId, 'notification:new', {
      id: notification._id.toString(),
      workspace: notification.workspace?.toString() || null,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      link: notification.link,
      read: notification.read,
      createdAt: notification.createdAt
    });

    return notification;
  } catch (error) {
    console.error(`[notification] Failed to create ${type}: ${error.message}`);
    return null;
  }
};
