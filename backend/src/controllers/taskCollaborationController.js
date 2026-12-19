import Task from '../models/Task.js';
import TaskComment from '../models/TaskComment.js';
import TaskActivity from '../models/TaskActivity.js';
import { findAuthorizedTask } from './taskController.js';
import { logTaskActivity } from '../services/activityService.js';
import { createNotification } from '../services/notificationService.js';
import { emitWorkspaceEvent } from '../realtime/socketServer.js';
import { createUploadSignature, isAllowedAttachmentUrl } from '../services/cloudinaryService.js';

export const listSubtasks = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const subtasks = await Task.find({ parentTask: auth.task._id }).sort({ createdAt: 1 });
    return res.status(200).json({ success: true, count: subtasks.length, data: subtasks });
  } catch (error) {
    return next(error);
  }
};

export const listComments = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const comments = await TaskComment.find({ task: auth.task._id })
      .populate('author', 'name email')
      .sort({ createdAt: 1 });

    const data = comments.map((c) => ({
      id: c._id.toString(),
      task: c.task.toString(),
      content: c.content,
      author: c.author
        ? { id: c.author._id.toString(), name: c.author.name, email: c.author.email }
        : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt
    }));

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return next(error);
  }
};

export const addComment = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const comment = await TaskComment.create({
      task: auth.task._id,
      workspace: auth.task.workspace || null,
      author: req.user._id,
      content: req.body.content
    });
    await comment.populate('author', 'name email');

    await logTaskActivity({
      task: auth.task,
      actorId: req.user._id,
      action: 'comment_added',
      details: `${req.user.name} commented on this task`
    });

    const payload = {
      id: comment._id.toString(),
      task: comment.task.toString(),
      content: comment.content,
      author: {
        id: comment.author._id.toString(),
        name: comment.author.name,
        email: comment.author.email
      },
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt
    };

    if (auth.task.workspace) {
      emitWorkspaceEvent(auth.task.workspace, 'comment:created', { taskId: auth.task._id.toString(), comment: payload });
    }

    const recipients = new Set([auth.task.user?.toString(), auth.task.assignee?.toString()].filter(Boolean));
    recipients.delete(req.user.id);
    for (const recipientId of recipients) {
      await createNotification({
        userId: recipientId,
        workspaceId: auth.task.workspace,
        type: 'comment_added',
        title: 'New comment on task',
        message: `${req.user.name} commented on "${auth.task.title}".`,
        link: `/tasks/${auth.task._id}`
      });
    }

    return res.status(201).json({
      success: true,
      data: payload
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const comment = await TaskComment.findOne({ _id: req.params.commentId, task: auth.task._id });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    const isAuthor = comment.author.toString() === req.user.id;
    if (!isAuthor && !['admin', 'manager'].includes(auth.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to delete this comment' });
    }

    await comment.deleteOne();
    await logTaskActivity({
      task: auth.task,
      actorId: req.user._id,
      action: 'comment_deleted',
      details: `${req.user.name} deleted a comment`
    });

    return res.status(200).json({ success: true, message: 'Comment deleted' });
  } catch (error) {
    return next(error);
  }
};

export const listActivities = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const activities = await TaskActivity.find({ task: auth.task._id })
      .populate('actor', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);

    const data = activities.map((a) => ({
      id: a._id.toString(),
      action: a.action,
      details: a.details,
      actor: a.actor
        ? { id: a.actor._id.toString(), name: a.actor.name, email: a.actor.email }
        : null,
      createdAt: a.createdAt
    }));

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return next(error);
  }
};

export const getAttachmentSignature = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const folder = `taskflow-pro/tasks/${auth.task._id}`;
    const signaturePayload = createUploadSignature({ folder });
    if (!signaturePayload) {
      return res.status(503).json({
        success: false,
        message: 'File attachments require Cloudinary configuration (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
      });
    }

    return res.status(200).json({ success: true, data: signaturePayload });
  } catch (error) {
    return next(error);
  }
};

export const addAttachment = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    if ((auth.task.attachments || []).length >= 20) {
      return res.status(400).json({
        success: false,
        message: 'A task cannot have more than 20 attachments'
      });
    }

    if (!isAllowedAttachmentUrl(req.body.url)) {
      return res.status(400).json({
        success: false,
        message: 'Attachment URL must be a valid HTTPS Cloudinary asset URL'
      });
    }

    const expectedPrefix = `taskflow-pro/tasks/${auth.task._id}/`;
    if (process.env.CLOUDINARY_CLOUD_NAME && !String(req.body.publicId || '').startsWith(expectedPrefix)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid attachment publicId for this task'
      });
    }

    const attachment = {
      publicId: req.body.publicId,
      url: req.body.url,
      originalName: req.body.originalName,
      mimeType: req.body.mimeType || 'application/octet-stream',
      size: Number(req.body.size || 0),
      uploadedBy: req.user._id,
      uploadedAt: new Date()
    };

    auth.task.attachments.push(attachment);
    await auth.task.save();

    await logTaskActivity({
      task: auth.task,
      actorId: req.user._id,
      action: 'attachment_added',
      details: `Attached "${attachment.originalName}"`
    });

    const created = auth.task.attachments[auth.task.attachments.length - 1];
    return res.status(201).json({ success: true, data: created });
  } catch (error) {
    return next(error);
  }
};

export const deleteAttachment = async (req, res, next) => {
  try {
    const auth = await findAuthorizedTask(req.params.id, req.user.id);
    if (!auth.task) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const attachment = auth.task.attachments.id(req.params.attachmentId);
    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Attachment not found' });
    }

    const isUploader = attachment.uploadedBy.toString() === req.user.id;
    if (!isUploader && !['admin', 'manager'].includes(auth.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to remove this attachment' });
    }

    const name = attachment.originalName;
    attachment.deleteOne();
    await auth.task.save();

    await logTaskActivity({
      task: auth.task,
      actorId: req.user._id,
      action: 'attachment_deleted',
      details: `Removed attachment "${name}"`
    });

    return res.status(200).json({ success: true, message: 'Attachment removed' });
  } catch (error) {
    return next(error);
  }
};
