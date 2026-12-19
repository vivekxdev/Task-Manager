import Workspace from '../models/Workspace.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';
import WorkspaceInvitation from '../models/WorkspaceInvitation.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { ensurePersonalWorkspace } from '../services/workspaceService.js';
import { evictUserFromWorkspace } from '../realtime/socketServer.js';

const formatWorkspace = (workspace, role, { isDefault = false, memberCount = 0, projectCount = 0 } = {}) => ({
  id: workspace._id.toString(),
  name: workspace.name,
  description: workspace.description,
  owner: workspace.owner.toString(),
  isPersonal: workspace.isPersonal,
  isArchived: workspace.isArchived,
  role,
  isDefault,
  memberCount,
  projectCount,
  createdAt: workspace.createdAt,
  updatedAt: workspace.updatedAt
});

export const listWorkspaces = async (req, res, next) => {
  try {
    await ensurePersonalWorkspace(req.user);

    const memberships = await WorkspaceMembership.find({ user: req.user._id }).lean();
    const workspaceIds = memberships.map((m) => m.workspace);
    const roleMap = new Map(memberships.map((m) => [m.workspace.toString(), m.role]));

    const workspaces = await Workspace.find({
      _id: { $in: workspaceIds },
      isArchived: false
    }).sort({ isPersonal: -1, createdAt: 1 });

    const activeIds = workspaces.map((w) => w._id);
    const [memberCounts, projectCounts] = await Promise.all([
      WorkspaceMembership.aggregate([
        { $match: { workspace: { $in: activeIds } } },
        { $group: { _id: '$workspace', count: { $sum: 1 } } }
      ]),
      Project.aggregate([
        { $match: { workspace: { $in: activeIds }, isArchived: false } },
        { $group: { _id: '$workspace', count: { $sum: 1 } } }
      ])
    ]);

    const memberCountMap = new Map(memberCounts.map((r) => [r._id.toString(), r.count]));
    const projectCountMap = new Map(projectCounts.map((r) => [r._id.toString(), r.count]));
    const defaultId = req.user.defaultWorkspace?.toString() || null;

    const data = workspaces.map((ws) => formatWorkspace(ws, roleMap.get(ws._id.toString()), {
      isDefault: ws._id.toString() === defaultId,
      memberCount: memberCountMap.get(ws._id.toString()) || 0,
      projectCount: projectCountMap.get(ws._id.toString()) || 0
    }));

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return next(error);
  }
};

export const createWorkspace = async (req, res, next) => {
  try {
    const { name, description = '' } = req.body;
    const workspace = await Workspace.create({
      name,
      description,
      owner: req.user._id,
      isPersonal: false
    });

    await WorkspaceMembership.create({
      workspace: workspace._id,
      user: req.user._id,
      role: 'admin'
    });

    return res.status(201).json({
      success: true,
      data: formatWorkspace(workspace, 'admin', {
        isDefault: false,
        memberCount: 1,
        projectCount: 0
      })
    });
  } catch (error) {
    return next(error);
  }
};

export const getWorkspace = async (req, res, next) => {
  try {
    const [memberCount, projectCount] = await Promise.all([
      WorkspaceMembership.countDocuments({ workspace: req.workspace._id }),
      Project.countDocuments({ workspace: req.workspace._id, isArchived: false })
    ]);

    return res.status(200).json({
      success: true,
      data: formatWorkspace(req.workspace, req.workspaceMembership.role, {
        isDefault: req.user.defaultWorkspace?.toString() === req.workspace._id.toString(),
        memberCount,
        projectCount
      })
    });
  } catch (error) {
    return next(error);
  }
};

export const updateWorkspace = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.description !== undefined) updates.description = req.body.description;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'body', message: 'Provide at least one field to update' }]
      });
    }

    const updated = await Workspace.findByIdAndUpdate(
      req.workspace._id,
      updates,
      { returnDocument: 'after', runValidators: true }
    );

    const [memberCount, projectCount] = await Promise.all([
      WorkspaceMembership.countDocuments({ workspace: updated._id }),
      Project.countDocuments({ workspace: updated._id, isArchived: false })
    ]);

    return res.status(200).json({
      success: true,
      data: formatWorkspace(updated, req.workspaceMembership.role, {
        isDefault: req.user.defaultWorkspace?.toString() === updated._id.toString(),
        memberCount,
        projectCount
      })
    });
  } catch (error) {
    return next(error);
  }
};

export const archiveWorkspace = async (req, res, next) => {
  try {
    if (req.workspace.isPersonal) {
      return res.status(400).json({
        success: false,
        message: 'Your personal default workspace cannot be archived'
      });
    }

    await Workspace.findByIdAndUpdate(req.workspace._id, {
      isArchived: true,
      archivedAt: new Date()
    });

    await WorkspaceInvitation.updateMany(
      { workspace: req.workspace._id, status: 'pending' },
      { $set: { status: 'revoked', respondedAt: new Date() } }
    );

    // If any user had this as their default workspace, fall back on next login/list.
    await User.updateMany(
      { defaultWorkspace: req.workspace._id },
      { $set: { defaultWorkspace: null } }
    );

    return res.status(200).json({
      success: true,
      message: 'Workspace archived successfully'
    });
  } catch (error) {
    return next(error);
  }
};

export const setDefaultWorkspace = async (req, res, next) => {
  try {
    await User.updateOne(
      { _id: req.user._id },
      { $set: { defaultWorkspace: req.workspace._id } }
    );

    return res.status(200).json({
      success: true,
      data: { defaultWorkspace: req.workspace._id.toString() }
    });
  } catch (error) {
    return next(error);
  }
};

export const listMembers = async (req, res, next) => {
  try {
    const memberships = await WorkspaceMembership.find({ workspace: req.workspace._id })
      .populate('user', 'name email createdAt')
      .sort({ createdAt: 1 });

    const data = memberships
      .filter((m) => m.user)
      .map((m) => ({
        id: m._id.toString(),
        userId: m.user._id.toString(),
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        isOwner: req.workspace.owner.toString() === m.user._id.toString(),
        joinedAt: m.createdAt
      }));

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return next(error);
  }
};

export const updateMemberRole = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    const target = await WorkspaceMembership.findOne({
      workspace: req.workspace._id,
      user: userId
    });
    if (!target) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (target.user.toString() === req.workspace.owner.toString() && role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Workspace owner must remain an admin'
      });
    }

    if (target.role === 'admin' && role !== 'admin') {
      const adminCount = await WorkspaceMembership.countDocuments({
        workspace: req.workspace._id,
        role: 'admin'
      });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Workspace must have at least one admin'
        });
      }
    }

    target.role = role;
    await target.save();

    return res.status(200).json({
      success: true,
      data: {
        userId: target.user.toString(),
        role: target.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const removeMember = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const isSelf = req.user._id.toString() === userId;

    if (!isSelf && req.workspaceMembership.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only workspace admins can remove other members'
      });
    }

    const target = await WorkspaceMembership.findOne({
      workspace: req.workspace._id,
      user: userId
    });
    if (!target) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (target.user.toString() === req.workspace.owner.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Workspace owner cannot be removed from the workspace'
      });
    }

    if (target.role === 'admin') {
      const adminCount = await WorkspaceMembership.countDocuments({
        workspace: req.workspace._id,
        role: 'admin'
      });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Workspace must have at least one admin'
        });
      }
    }

    await target.deleteOne();
    await Project.updateMany(
      { workspace: req.workspace._id },
      { $pull: { members: target.user } }
    );
    await Task.updateMany(
      { workspace: req.workspace._id, assignee: target.user },
      { $set: { assignee: null } }
    );
    await User.updateOne(
      { _id: target.user, defaultWorkspace: req.workspace._id },
      { $set: { defaultWorkspace: null } }
    );
    await evictUserFromWorkspace(req.workspace._id, target.user);

    return res.status(200).json({
      success: true,
      message: isSelf ? 'You left the workspace' : 'Member removed successfully'
    });
  } catch (error) {
    return next(error);
  }
};
