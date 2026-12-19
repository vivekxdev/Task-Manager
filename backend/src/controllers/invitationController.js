import WorkspaceInvitation from '../models/WorkspaceInvitation.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';
import Workspace from '../models/Workspace.js';
import User from '../models/User.js';
import { createNotification } from '../services/notificationService.js';

const formatInvitation = (inv) => ({
  id: inv._id.toString(),
  workspaceId: inv.workspace?._id ? inv.workspace._id.toString() : inv.workspace.toString(),
  workspaceName: inv.workspace?.name || undefined,
  email: inv.email,
  role: inv.role,
  status: inv.status,
  invitedBy: inv.invitedBy?.name
    ? { id: inv.invitedBy._id.toString(), name: inv.invitedBy.name, email: inv.invitedBy.email }
    : inv.invitedBy?.toString(),
  expiresAt: inv.expiresAt,
  createdAt: inv.createdAt
});

export const listWorkspaceInvitations = async (req, res, next) => {
  try {
    const invitations = await WorkspaceInvitation.find({
      workspace: req.workspace._id,
      status: 'pending',
      expiresAt: { $gt: new Date() }
    })
      .populate('invitedBy', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: invitations.length,
      data: invitations.map(formatInvitation)
    });
  } catch (error) {
    return next(error);
  }
};

export const createInvitation = async (req, res, next) => {
  try {
    const email = req.body.email.trim().toLowerCase();
    const role = req.body.role || 'member';

    if (req.workspaceMembership.role === 'manager' && role !== 'member') {
      return res.status(403).json({
        success: false,
        message: 'Managers can only invite users with the member role'
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      const existingMember = await WorkspaceMembership.findOne({
        workspace: req.workspace._id,
        user: existingUser._id
      });
      if (existingMember) {
        return res.status(409).json({
          success: false,
          message: 'This user is already a member of the workspace'
        });
      }
    }

    const existingPending = await WorkspaceInvitation.findOne({
      workspace: req.workspace._id,
      email,
      status: 'pending',
      expiresAt: { $gt: new Date() }
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: 'A pending invitation already exists for this email'
      });
    }

    const invitation = await WorkspaceInvitation.create({
      workspace: req.workspace._id,
      email,
      role,
      invitedBy: req.user._id,
      status: 'pending',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    await invitation.populate('invitedBy', 'name email');

    if (existingUser) {
      await createNotification({
        userId: existingUser._id,
        workspaceId: req.workspace._id,
        type: 'invitation_received',
        title: 'Workspace invitation',
        message: `${req.user.name} invited you to join "${req.workspace.name}" as ${role}.`,
        link: '/invitations'
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        ...formatInvitation(invitation),
        workspaceName: req.workspace.name
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const revokeInvitation = async (req, res, next) => {
  try {
    const invitation = await WorkspaceInvitation.findOne({
      _id: req.params.invitationId,
      workspace: req.workspace._id,
      status: 'pending'
    });

    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Invitation not found' });
    }

    if (req.workspaceMembership.role === 'manager' && invitation.role !== 'member') {
      return res.status(403).json({
        success: false,
        message: 'Managers can only revoke member invitations'
      });
    }

    invitation.status = 'revoked';
    invitation.respondedAt = new Date();
    await invitation.save();

    return res.status(200).json({
      success: true,
      message: 'Invitation revoked successfully'
    });
  } catch (error) {
    return next(error);
  }
};

export const listMyInvitations = async (req, res, next) => {
  try {
    const invitations = await WorkspaceInvitation.find({
      email: req.user.email.toLowerCase(),
      status: 'pending',
      expiresAt: { $gt: new Date() }
    })
      .populate('workspace', 'name description isArchived')
      .populate('invitedBy', 'name email')
      .sort({ createdAt: -1 });

    const active = invitations.filter((inv) => inv.workspace && !inv.workspace.isArchived);

    return res.status(200).json({
      success: true,
      count: active.length,
      data: active.map(formatInvitation)
    });
  } catch (error) {
    return next(error);
  }
};

export const acceptInvitation = async (req, res, next) => {
  try {
    const invitation = await WorkspaceInvitation.findOne({
      _id: req.params.invitationId,
      email: req.user.email.toLowerCase(),
      status: 'pending',
      expiresAt: { $gt: new Date() }
    });

    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Invitation not found or expired' });
    }

    const workspace = await Workspace.findOne({ _id: invitation.workspace, isArchived: false });
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace is no longer available' });
    }

    await WorkspaceMembership.findOneAndUpdate(
      { workspace: workspace._id, user: req.user._id },
      { $setOnInsert: { role: invitation.role } },
      { upsert: true, returnDocument: 'after' }
    );

    invitation.status = 'accepted';
    invitation.respondedAt = new Date();
    await invitation.save();

    return res.status(200).json({
      success: true,
      message: 'Invitation accepted',
      data: {
        workspaceId: workspace._id.toString(),
        workspaceName: workspace.name,
        role: invitation.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const rejectInvitation = async (req, res, next) => {
  try {
    const invitation = await WorkspaceInvitation.findOne({
      _id: req.params.invitationId,
      email: req.user.email.toLowerCase(),
      status: 'pending',
      expiresAt: { $gt: new Date() }
    });

    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Invitation not found or expired' });
    }

    invitation.status = 'rejected';
    invitation.respondedAt = new Date();
    await invitation.save();

    return res.status(200).json({
      success: true,
      message: 'Invitation rejected'
    });
  } catch (error) {
    return next(error);
  }
};
