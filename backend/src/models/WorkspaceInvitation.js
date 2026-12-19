import mongoose from 'mongoose';
import { WORKSPACE_ROLES } from './WorkspaceMembership.js';

export const INVITATION_STATUSES = Object.freeze(['pending', 'accepted', 'rejected', 'revoked']);

const workspaceInvitationSchema = new mongoose.Schema({
  workspace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  email: {
    type: String,
    required: [true, 'Please provide an email address'],
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email']
  },
  role: {
    type: String,
    enum: WORKSPACE_ROLES,
    default: 'member',
    required: true
  },
  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: INVITATION_STATUSES,
    default: 'pending',
    required: true
  },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  },
  respondedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

workspaceInvitationSchema.index({ workspace: 1, email: 1, status: 1 });
workspaceInvitationSchema.index({ email: 1, status: 1, expiresAt: 1 });

export default mongoose.model('WorkspaceInvitation', workspaceInvitationSchema);
