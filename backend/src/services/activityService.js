import TaskActivity from '../models/TaskActivity.js';

export const logTaskActivity = async ({ task, actorId, action, details = '' }) => {
  try {
    await TaskActivity.create({
      task: task._id,
      workspace: task.workspace || null,
      actor: actorId,
      action,
      details: String(details).slice(0, 500)
    });
  } catch (error) {
    console.error(`[activity] Failed to log ${action} for task ${task?._id}: ${error.message}`);
  }
};
