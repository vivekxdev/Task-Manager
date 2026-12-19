import mongoose from 'mongoose';
import Task from '../models/Task.js';
import TaskComment from '../models/TaskComment.js';
import TaskActivity from '../models/TaskActivity.js';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';
import { logTaskActivity } from '../services/activityService.js';
import { createNotification } from '../services/notificationService.js';
import { emitWorkspaceEvent } from '../realtime/socketServer.js';
import {
  DEFAULT_TASK_LIMIT,
  DEFAULT_TASK_PAGE,
  MAX_TASK_LIMIT,
  pickEditableTaskFields,
  sortableTaskFields
} from '../utils/taskFields.js';

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getMembership = async (workspaceId, userId) => {
  const workspace = await Workspace.findOne({ _id: workspaceId, isArchived: false }).select('_id');
  if (!workspace) return null;
  return WorkspaceMembership.findOne({ workspace: workspaceId, user: userId }).select('role workspace');
};

export const findAuthorizedTask = async (taskId, userId, { requireDeletePermission = false } = {}) => {
  const task = await Task.findById(taskId);
  if (!task) {
    return { status: 404, message: 'Task not found' };
  }

  const isOwner = task.user.toString() === userId.toString();

  if (!task.workspace) {
    if (!isOwner) {
      return { status: 404, message: 'Task not found' };
    }
    return { task, role: 'admin' };
  }

  const membership = await getMembership(task.workspace, userId);
  if (!membership) {
    // Allow personal owner fallback only if workspace was archived; otherwise isolate strictly.
    return { status: 404, message: 'Task not found' };
  }

  if (requireDeletePermission && !isOwner && !['admin', 'manager'].includes(membership.role)) {
    return { status: 403, message: 'You do not have permission to delete this task' };
  }

  return { task, role: membership.role };
};

const resolveWorkspaceAndProject = async (user, { workspaceId, projectId }, fallbackWorkspaceId = null) => {
  if (projectId) {
    const project = await Project.findOne({ _id: projectId, isArchived: false }).select('_id workspace');
    if (!project) {
      return { status: 404, message: 'Project not found' };
    }
    const membership = await getMembership(project.workspace, user._id);
    if (!membership) {
      return { status: 404, message: 'Project not found' };
    }
    if (workspaceId && project.workspace.toString() !== workspaceId.toString()) {
      return { status: 400, message: 'Project does not belong to the specified workspace' };
    }
    return { workspace: project.workspace, project: project._id };
  }

  if (workspaceId) {
    const membership = await getMembership(workspaceId, user._id);
    if (!membership) {
      return { status: 404, message: 'Workspace not found' };
    }
    return { workspace: membership.workspace, project: projectId === null ? null : undefined };
  }

  return {
    workspace: fallbackWorkspaceId !== null ? fallbackWorkspaceId : (user.defaultWorkspace || null),
    project: projectId === null ? null : undefined
  };
};

export const getTasks = async (req, res, next) => {
  try {
    const {
      search,
      status,
      priority,
      overdue,
      workspace,
      project,
      assignee,
      label,
      sortBy,
      sortOrder,
      page = DEFAULT_TASK_PAGE,
      limit = DEFAULT_TASK_LIMIT
    } = req.query;

    const query = {};

    if (project) {
      const targetProject = await Project.findById(project).select('_id workspace');
      if (!targetProject) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      const membership = await getMembership(targetProject.workspace, req.user._id);
      if (!membership) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      if (workspace && targetProject.workspace.toString() !== workspace) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      query.workspace = targetProject.workspace;
      query.project = targetProject._id;
    } else if (workspace) {
      const membership = await getMembership(workspace, req.user._id);
      if (!membership) {
        return res.status(404).json({ success: false, message: 'Workspace not found' });
      }
      query.workspace = membership.workspace;
    } else {
      query.user = req.user.id;
    }

    const searchTerm = typeof search === 'string' ? search.trim() : '';

    if (searchTerm) {
      const literalSearch = escapeRegExp(searchTerm);
      query.$or = [
        { title: { $regex: literalSearch, $options: 'i' } },
        { description: { $regex: literalSearch, $options: 'i' } }
      ];
    }

    if (status === 'pending') {
      query.status = { $in: ['todo', 'in_progress'] };
    } else if (status) {
      query.status = status;
    }

    if (priority) {
      query.priority = priority;
    }

    if (assignee) {
      query.assignee = assignee;
    }

    if (label) {
      query.labels = label.trim().toLowerCase();
    }

    if (overdue === 'true') {
      const now = new Date();
      if (query.status === 'completed') {
        query._id = { $in: [] };
      } else {
        query.dueDate = { $ne: null, $lt: now };
        if (!query.status) {
          query.status = { $ne: 'completed' };
        }
      }
    } else if (overdue === 'false') {
      const now = new Date();
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { dueDate: null },
            { dueDate: { $gte: now } },
            { status: 'completed' }
          ]
        }
      ];
    }

    const sortField = sortBy || 'createdAt';
    const sortDirection = sortOrder || (sortBy ? 'asc' : 'desc');
    const sortOptions = {
      [sortableTaskFields.includes(sortField) ? sortField : 'createdAt']: sortDirection === 'asc' ? 1 : -1
    };
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const skip = (pageNum - 1) * limitNum;

    if (
      !Number.isSafeInteger(pageNum) ||
      pageNum < 1 ||
      !Number.isSafeInteger(limitNum) ||
      limitNum < 1 ||
      limitNum > MAX_TASK_LIMIT ||
      !Number.isSafeInteger(skip)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'query.pagination', message: 'page and limit are invalid' }]
      });
    }

    const total = await Task.countDocuments(query);
    const tasks = await Task.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      count: tasks.length,
      total,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      },
      data: tasks
    });
  } catch (error) {
    return next(error);
  }
};

export const getTask = async (req, res, next) => {
  try {
    const result = await findAuthorizedTask(req.params.id, req.user.id);
    if (!result.task) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    return res.status(200).json({ success: true, data: result.task });
  } catch (error) {
    return next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const payload = pickEditableTaskFields(req.body);
    const resolved = await resolveWorkspaceAndProject(req.user, {
      workspaceId: payload.workspace,
      projectId: payload.project
    });

    if (resolved.status) {
      return res.status(resolved.status).json({ success: false, message: resolved.message });
    }

    const taskData = {
      ...payload,
      completedAt: payload.status === 'completed' ? new Date() : null,
      user: req.user.id,
      workspace: resolved.workspace || null,
      project: resolved.project ?? null
    };

    if (Array.isArray(taskData.labels)) {
      taskData.labels = [...new Set(taskData.labels.map((l) => l.trim().toLowerCase()).filter(Boolean))];
    }

    if (taskData.assignee && taskData.workspace) {
      const assigneeMember = await WorkspaceMembership.findOne({
        workspace: taskData.workspace,
        user: taskData.assignee
      });
      if (!assigneeMember) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.assignee', message: 'Assignee must belong to this workspace' }]
        });
      }
    } else if (taskData.assignee && taskData.assignee !== req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'body.assignee', message: 'Cannot assign personal task to another user' }]
      });
    }

    if (taskData.parentTask) {
      const parent = await Task.findById(taskData.parentTask).select('_id workspace user');
      if (!parent) {
        return res.status(404).json({ success: false, message: 'Parent task not found' });
      }
      const sameScope = taskData.workspace
        ? parent.workspace?.toString() === taskData.workspace.toString()
        : parent.user.toString() === req.user.id;
      if (!sameScope) {
        return res.status(404).json({ success: false, message: 'Parent task not found' });
      }
    }

    if (Array.isArray(taskData.dependencies) && taskData.dependencies.length > 0) {
      const uniqueDeps = [...new Set(taskData.dependencies.map(String))];
      const deps = await Task.find({ _id: { $in: uniqueDeps } }).select('_id workspace user');
      if (deps.length !== uniqueDeps.length) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.dependencies', message: 'One or more dependency tasks were not found' }]
        });
      }
      const allValidScope = deps.every((d) => (
        taskData.workspace
          ? d.workspace?.toString() === taskData.workspace.toString()
          : d.user.toString() === req.user.id
      ));
      if (!allValidScope) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.dependencies', message: 'Dependencies must belong to the same workspace' }]
        });
      }
      taskData.dependencies = uniqueDeps;
    }

    const task = await Task.create(taskData);
    await logTaskActivity({
      task,
      actorId: req.user._id,
      action: 'created',
      details: `Created task "${task.title}"`
    });
    if (task.workspace) {
      emitWorkspaceEvent(task.workspace, 'task:created', { task });
    }
    if (task.assignee && task.assignee.toString() !== req.user.id) {
      await createNotification({
        userId: task.assignee,
        workspaceId: task.workspace,
        type: 'task_assigned',
        title: 'Task assigned to you',
        message: `${req.user.name} assigned "${task.title}" to you.`,
        link: `/tasks/${task._id}`
      });
    }
    return res.status(201).json({ success: true, data: task });
  } catch (error) {
    return next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const result = await findAuthorizedTask(req.params.id, req.user.id);
    if (!result.task) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const payload = pickEditableTaskFields(req.body);
    if (payload.workspace !== undefined || payload.project !== undefined) {
      const targetWorkspace = payload.workspace !== undefined
        ? payload.workspace
        : result.task.workspace;
      const targetProject = payload.project !== undefined
        ? payload.project
        : undefined;

      const resolved = await resolveWorkspaceAndProject(
        req.user,
        { workspaceId: targetWorkspace, projectId: targetProject },
        result.task.workspace
      );
      if (resolved.status) {
        return res.status(resolved.status).json({ success: false, message: resolved.message });
      }
      if (resolved.workspace !== undefined) {
        payload.workspace = resolved.workspace;
      }
      if (resolved.project !== undefined) {
        payload.project = resolved.project;
      }
    }

    const effectiveWorkspace = payload.workspace !== undefined ? payload.workspace : result.task.workspace;
    const workspaceChanged = (
      payload.workspace !== undefined &&
      String(payload.workspace || '') !== String(result.task.workspace || '')
    );

    if (workspaceChanged) {
      if (payload.project === undefined && result.task.project) payload.project = null;
      if (payload.assignee === undefined && result.task.assignee) payload.assignee = null;
      if (payload.parentTask === undefined && result.task.parentTask) payload.parentTask = null;
      if (payload.dependencies === undefined && result.task.dependencies?.length) payload.dependencies = [];
    }

    if (Array.isArray(payload.labels)) {
      payload.labels = [...new Set(payload.labels.map((l) => l.trim().toLowerCase()).filter(Boolean))];
    }

    if (payload.assignee) {
      if (effectiveWorkspace) {
        const assigneeMember = await WorkspaceMembership.findOne({
          workspace: effectiveWorkspace,
          user: payload.assignee
        });
        if (!assigneeMember) {
          return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: [{ field: 'body.assignee', message: 'Assignee must belong to this workspace' }]
          });
        }
      } else if (payload.assignee !== req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.assignee', message: 'Cannot assign personal task to another user' }]
        });
      }
    }

    if (payload.parentTask) {
      if (payload.parentTask.toString() === result.task._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.parentTask', message: 'Task cannot be its own parent' }]
        });
      }
      const parent = await Task.findById(payload.parentTask).select('_id workspace user');
      const sameScope = parent && (
        effectiveWorkspace
          ? parent.workspace?.toString() === effectiveWorkspace.toString()
          : parent.user.toString() === req.user.id
      );
      if (!sameScope) {
        return res.status(404).json({ success: false, message: 'Parent task not found' });
      }
    }

    if (Array.isArray(payload.dependencies)) {
      const uniqueDeps = [...new Set(payload.dependencies.map(String))];
      if (uniqueDeps.includes(result.task._id.toString())) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.dependencies', message: 'Task cannot depend on itself' }]
        });
      }
      if (uniqueDeps.length > 0) {
        const deps = await Task.find({ _id: { $in: uniqueDeps } }).select('_id workspace user');
        const allValidScope = deps.length === uniqueDeps.length && deps.every((d) => (
          effectiveWorkspace
            ? d.workspace?.toString() === effectiveWorkspace.toString()
            : d.user.toString() === req.user.id
        ));
        if (!allValidScope) {
          return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: [{ field: 'body.dependencies', message: 'Dependencies must exist in the same workspace' }]
          });
        }
      }
      payload.dependencies = uniqueDeps;
    }

    const previousStatus = result.task.status;
    const previousPriority = result.task.priority;
    const previousAssignee = result.task.assignee?.toString() || null;

    if (payload.status && payload.status !== previousStatus) {
      payload.completedAt = payload.status === 'completed' ? new Date() : null;
    }
    if (payload.reminderAt !== undefined) {
      const nextTime = payload.reminderAt ? new Date(payload.reminderAt).getTime() : null;
      const prevTime = result.task.reminderAt ? new Date(result.task.reminderAt).getTime() : null;
      if (nextTime !== prevTime) {
        payload.reminderSentAt = null;
      }
    }

    const task = await Task.findByIdAndUpdate(
      result.task._id,
      payload,
      { returnDocument: 'after', runValidators: true }
    );

    if (payload.status && payload.status !== previousStatus) {
      await logTaskActivity({
        task,
        actorId: req.user._id,
        action: 'status_changed',
        details: `Status changed from ${previousStatus} to ${payload.status}`
      });
    } else if (payload.priority && payload.priority !== previousPriority) {
      await logTaskActivity({
        task,
        actorId: req.user._id,
        action: 'priority_changed',
        details: `Priority changed from ${previousPriority} to ${payload.priority}`
      });
    } else if (payload.assignee !== undefined && (payload.assignee || null) !== previousAssignee) {
      await logTaskActivity({
        task,
        actorId: req.user._id,
        action: 'assigned',
        details: payload.assignee ? `Task assigned` : `Task unassigned`
      });
    } else if (payload.dependencies !== undefined) {
      await logTaskActivity({
        task,
        actorId: req.user._id,
        action: 'dependency_updated',
        details: `Updated dependencies (${task.dependencies.length})`
      });
    } else {
      await logTaskActivity({
        task,
        actorId: req.user._id,
        action: 'updated',
        details: `Updated task details`
      });
    }

    if (task.workspace) {
      emitWorkspaceEvent(task.workspace, 'task:updated', { task });
    }
    if (task.assignee && task.assignee.toString() !== previousAssignee && task.assignee.toString() !== req.user.id) {
      await createNotification({
        userId: task.assignee,
        workspaceId: task.workspace,
        type: 'task_assigned',
        title: 'Task assigned to you',
        message: `${req.user.name} assigned "${task.title}" to you.`,
        link: `/tasks/${task._id}`
      });
    } else if (
      payload.status &&
      payload.status !== previousStatus &&
      task.assignee &&
      task.assignee.toString() !== req.user.id
    ) {
      await createNotification({
        userId: task.assignee,
        workspaceId: task.workspace,
        type: 'task_updated',
        title: 'Task status updated',
        message: `"${task.title}" moved from ${previousStatus} to ${payload.status}.`,
        link: `/tasks/${task._id}`
      });
    }

    return res.status(200).json({ success: true, data: task });
  } catch (error) {
    return next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const result = await findAuthorizedTask(req.params.id, req.user.id, {
      requireDeletePermission: true
    });
    if (!result.task) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    await Task.findByIdAndDelete(result.task._id);
    await Promise.all([
      TaskComment.deleteMany({ task: result.task._id }),
      TaskActivity.deleteMany({ task: result.task._id }),
      Task.updateMany({ parentTask: result.task._id }, { $set: { parentTask: null } }),
      Task.updateMany({ dependencies: result.task._id }, { $pull: { dependencies: result.task._id } })
    ]);
    if (result.task.workspace) {
      emitWorkspaceEvent(result.task.workspace, 'task:deleted', { taskId: result.task._id.toString() });
    }
    return res.status(200).json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    return next(error);
  }
};

export const getDashboardStats = async (req, res, next) => {
  try {
    let matchFilter = { user: req.user._id };

    if (req.query.workspace) {
      if (!mongoose.isObjectIdOrHexString(req.query.workspace)) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'query.workspace', message: 'workspace must be a valid workspace ID' }]
        });
      }
      const membership = await getMembership(req.query.workspace, req.user._id);
      if (!membership) {
        return res.status(404).json({ success: false, message: 'Workspace not found' });
      }
      matchFilter = { workspace: new mongoose.Types.ObjectId(req.query.workspace) };
    }

    const now = new Date();
    const [counts = {}] = await Task.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          todoTasks: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
          inProgressTasks: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          pendingTasks: {
            $sum: { $cond: [{ $in: ['$status', ['todo', 'in_progress']] }, 1, 0] }
          },
          lowPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'low'] }, 1, 0] } },
          mediumPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'medium'] }, 1, 0] } },
          highPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'high'] }, 1, 0] } },
          urgentPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] } },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: [{ $ifNull: ['$dueDate', null] }, null] },
                    { $lt: ['$dueDate', now] },
                    { $ne: ['$status', 'completed'] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const recentTasks = await Task.find(matchFilter)
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      data: {
        totalTasks: counts.totalTasks || 0,
        todoTasks: counts.todoTasks || 0,
        inProgressTasks: counts.inProgressTasks || 0,
        completedTasks: counts.completedTasks || 0,
        pendingTasks: counts.pendingTasks || 0,
        lowPriorityTasks: counts.lowPriorityTasks || 0,
        mediumPriorityTasks: counts.mediumPriorityTasks || 0,
        highPriorityTasks: counts.highPriorityTasks || 0,
        urgentPriorityTasks: counts.urgentPriorityTasks || 0,
        overdueTasks: counts.overdueTasks || 0,
        recentTasks
      }
    });
  } catch (error) {
    return next(error);
  }
};
