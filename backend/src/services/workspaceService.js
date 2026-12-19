import Workspace from '../models/Workspace.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';
import Task from '../models/Task.js';
import User from '../models/User.js';

export const ensurePersonalWorkspace = async (user) => {
  if (!user || !user._id) {
    throw new Error('Valid user is required to ensure personal workspace');
  }

  let workspace = null;

  if (user.defaultWorkspace) {
    const existingDefault = await Workspace.findOne({
      _id: user.defaultWorkspace,
      isArchived: false
    });
    if (existingDefault) {
      const membership = await WorkspaceMembership.findOne({
        workspace: existingDefault._id,
        user: user._id
      });
      if (membership) {
        workspace = existingDefault;
      }
    }
  }

  if (!workspace) {
    workspace = await Workspace.findOne({
      owner: user._id,
      isPersonal: true,
      isArchived: false
    });
  }

  if (!workspace) {
    const firstMembership = await WorkspaceMembership.findOne({ user: user._id })
      .sort({ createdAt: 1 });
    if (firstMembership) {
      const candidate = await Workspace.findOne({
        _id: firstMembership.workspace,
        isArchived: false
      });
      if (candidate) {
        workspace = candidate;
      }
    }
  }

  if (!workspace) {
    workspace = await Workspace.create({
      name: `${user.name}'s Workspace`.slice(0, 80),
      description: 'Personal default workspace',
      owner: user._id,
      isPersonal: true
    });
    await WorkspaceMembership.findOneAndUpdate(
      { workspace: workspace._id, user: user._id },
      { $setOnInsert: { role: 'admin' } },
      { upsert: true, returnDocument: 'after' }
    );
  } else {
    const membership = await WorkspaceMembership.findOne({
      workspace: workspace._id,
      user: user._id
    });
    if (!membership && workspace.owner.toString() === user._id.toString()) {
      await WorkspaceMembership.create({
        workspace: workspace._id,
        user: user._id,
        role: 'admin'
      });
    }
  }

  if (!user.defaultWorkspace || user.defaultWorkspace.toString() !== workspace._id.toString()) {
    await User.updateOne({ _id: user._id }, { $set: { defaultWorkspace: workspace._id } });
    user.defaultWorkspace = workspace._id;
  }

  // Idempotently backfill legacy tasks that predate P1 workspaces.
  await Task.updateMany(
    { user: user._id, $or: [{ workspace: null }, { workspace: { $exists: false } }] },
    { $set: { workspace: workspace._id } }
  );

  return workspace;
};
