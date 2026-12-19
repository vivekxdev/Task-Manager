import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';

const validateWorkspaceMembers = async (workspaceId, memberIds) => {
  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    return [];
  }
  const uniqueIds = [...new Set(memberIds.map((id) => String(id)))];
  const memberships = await WorkspaceMembership.find({
    workspace: workspaceId,
    user: { $in: uniqueIds }
  }).select('user');

  if (memberships.length !== uniqueIds.length) {
    return null;
  }
  return memberships.map((m) => m.user);
};

const getProjectTaskStatsMap = async (projectIds) => {
  if (projectIds.length === 0) {
    return new Map();
  }
  const rows = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        inProgressTasks: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        todoTasks: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } }
      }
    }
  ]);

  return new Map(rows.map((r) => [r._id.toString(), {
    totalTasks: r.totalTasks,
    completedTasks: r.completedTasks,
    inProgressTasks: r.inProgressTasks,
    todoTasks: r.todoTasks,
    progress: r.totalTasks > 0 ? Math.round((r.completedTasks / r.totalTasks) * 100) : 0
  }]));
};

const emptyStats = () => ({
  totalTasks: 0,
  completedTasks: 0,
  inProgressTasks: 0,
  todoTasks: 0,
  progress: 0
});

const formatProject = (project, stats = emptyStats()) => ({
  id: project._id.toString(),
  _id: project._id.toString(),
  workspace: project.workspace.toString(),
  name: project.name,
  description: project.description,
  status: project.status,
  deadline: project.deadline,
  members: (project.members || []).map((m) => (
    m && typeof m === 'object' && m._id
      ? { id: m._id.toString(), name: m.name, email: m.email }
      : m.toString()
  )),
  createdBy: project.createdBy?.toString(),
  isArchived: project.isArchived,
  archivedAt: project.archivedAt,
  stats,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt
});

export const listProjects = async (req, res, next) => {
  try {
    const query = { workspace: req.workspace._id };
    if (req.query.includeArchived !== 'true') {
      query.isArchived = false;
    }
    if (req.query.status) {
      query.status = req.query.status;
    }

    const projects = await Project.find(query)
      .populate('members', 'name email')
      .sort({ isArchived: 1, createdAt: -1 });

    const statsMap = await getProjectTaskStatsMap(projects.map((p) => p._id));
    const data = projects.map((project) => (
      formatProject(project, statsMap.get(project._id.toString()) || emptyStats())
    ));

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const { name, description = '', status = 'active', deadline = null, members = [] } = req.body;
    const validMembers = await validateWorkspaceMembers(req.workspace._id, members);
    if (validMembers === null) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'body.members', message: 'All project members must belong to this workspace' }]
      });
    }

    const isArchived = status === 'archived';
    const project = await Project.create({
      workspace: req.workspace._id,
      name,
      description,
      status,
      deadline,
      isArchived,
      archivedAt: isArchived ? new Date() : null,
      members: validMembers.length > 0 ? validMembers : [req.user._id],
      createdBy: req.user._id
    });

    await project.populate('members', 'name email');

    return res.status(201).json({
      success: true,
      data: formatProject(project, emptyStats())
    });
  } catch (error) {
    return next(error);
  }
};

export const getProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      workspace: req.workspace._id
    }).populate('members', 'name email');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const statsMap = await getProjectTaskStatsMap([new mongoose.Types.ObjectId(project._id)]);
    return res.status(200).json({
      success: true,
      data: formatProject(project, statsMap.get(project._id.toString()) || emptyStats())
    });
  } catch (error) {
    return next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      workspace: req.workspace._id
    });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const updates = {};
    for (const field of ['name', 'description', 'status', 'deadline']) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (req.body.status === 'archived') {
      updates.isArchived = true;
      updates.archivedAt = new Date();
    } else if (req.body.status !== undefined && project.isArchived) {
      updates.isArchived = false;
      updates.archivedAt = null;
    }

    if (req.body.members !== undefined) {
      const validMembers = await validateWorkspaceMembers(req.workspace._id, req.body.members);
      if (validMembers === null) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'body.members', message: 'All project members must belong to this workspace' }]
        });
      }
      updates.members = validMembers;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'body', message: 'Provide at least one field to update' }]
      });
    }

    const updated = await Project.findByIdAndUpdate(
      project._id,
      updates,
      { returnDocument: 'after', runValidators: true }
    ).populate('members', 'name email');

    const statsMap = await getProjectTaskStatsMap([updated._id]);
    return res.status(200).json({
      success: true,
      data: formatProject(updated, statsMap.get(updated._id.toString()) || emptyStats())
    });
  } catch (error) {
    return next(error);
  }
};

export const archiveProject = async (req, res, next) => {
  try {
    const project = await Project.findOneAndUpdate(
      { _id: req.params.projectId, workspace: req.workspace._id },
      { status: 'archived', isArchived: true, archivedAt: new Date() },
      { returnDocument: 'after' }
    );

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Project archived successfully'
    });
  } catch (error) {
    return next(error);
  }
};
