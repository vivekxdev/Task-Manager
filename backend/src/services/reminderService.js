import Task from '../models/Task.js';
import User from '../models/User.js';
import { createNotification } from './notificationService.js';
import { sendEmail } from './emailService.js';

const escapeHtml = (value) => (
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
);

let reminderTimer = null;

export const processDueReminders = async ({ now = new Date(), limit = 25 } = {}) => {
  const dueTasks = await Task.find({
    status: { $ne: 'completed' },
    reminderAt: { $ne: null, $lte: now },
    reminderSentAt: null
  })
    .select('_id title user assignee workspace reminderAt')
    .sort({ reminderAt: 1 })
    .limit(limit)
    .lean();

  let sentCount = 0;

  for (const task of dueTasks) {
    // Atomically claim this reminder so concurrent instances cannot send duplicates.
    const claimed = await Task.findOneAndUpdate(
      { _id: task._id, reminderSentAt: null, status: { $ne: 'completed' } },
      { $set: { reminderSentAt: now } },
      { returnDocument: 'after' }
    );
    if (!claimed) continue;

    const recipientId = claimed.assignee || claimed.user;
    await createNotification({
      userId: recipientId,
      workspaceId: claimed.workspace,
      type: 'task_updated',
      title: 'Task reminder',
      message: `Reminder: "${claimed.title}" needs your attention.`,
      link: `/tasks/${claimed._id}`
    });

    try {
      const recipient = await User.findById(recipientId).select('name email');
      if (recipient?.email) {
        const safeName = escapeHtml(recipient.name || 'there');
        const safeTitle = escapeHtml(claimed.title);
        await sendEmail({
          to: recipient.email,
          subject: `Reminder: ${claimed.title}`,
          text: `Hi ${recipient.name || 'there'},\n\nThis is your TaskFlow Pro reminder for task "${claimed.title}".`,
          html: `<p>Hi ${safeName},</p><p>This is your TaskFlow Pro reminder for task <strong>${safeTitle}</strong>.</p>`
        });
      }
    } catch {
      // In-app notification already delivered; do not roll back reminder claim.
    }

    sentCount += 1;
  }

  return sentCount;
};

export const startReminderScheduler = (intervalMs = 60_000) => {
  if (reminderTimer) return reminderTimer;
  reminderTimer = setInterval(() => {
    processDueReminders().catch(() => {
      // Prevent unhandled promise rejection inside interval worker.
    });
  }, intervalMs);
  if (typeof reminderTimer.unref === 'function') {
    reminderTimer.unref();
  }
  return reminderTimer;
};

export const stopReminderScheduler = () => {
  if (!reminderTimer) return;
  clearInterval(reminderTimer);
  reminderTimer = null;
};
