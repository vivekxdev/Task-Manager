import mongoose from 'mongoose';
import Workspace from '../models/Workspace.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';

export const requireWorkspaceMember = async (req, res, next) => {
  try {
    const workspaceId = req.params.workspaceId;
    if (!mongoose.isObjectIdOrHexString(workspaceId)) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'params.workspaceId', message: 'workspaceId must be a valid workspace ID' }]
      });
    }

    const workspace = await Workspace.findOne({ _id: workspaceId, isArchived: false });
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const membership = await WorkspaceMembership.findOne({
      workspace: workspace._id,
      user: req.user._id
    });
    if (!membership) {
      // Return 404 to avoid disclosing existence of other tenants' workspaces.
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    req.workspace = workspace;
    req.workspaceMembership = membership;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireWorkspaceRole = (...allowedRoles) => (req, res, next) => {
  if (!req.workspaceMembership || !allowedRoles.includes(req.workspaceMembership.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to perform this action in this workspace'
    });
  }
  return next();
};
