import mongoose from 'mongoose';

export const WORKSPACE_ROLES = Object.freeze(['admin', 'manager', 'member']);

const workspaceMembershipSchema = new mongoose.Schema({
  workspace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  role: {
    type: String,
    enum: WORKSPACE_ROLES,
    default: 'member',
    required: true
  }
}, { timestamps: true });

workspaceMembershipSchema.index({ workspace: 1, user: 1 }, { unique: true });
workspaceMembershipSchema.index({ user: 1, role: 1 });

export default mongoose.model('WorkspaceMembership', workspaceMembershipSchema);
