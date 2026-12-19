import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import { getMembership } from './taskController.js';
import { generateAiText, getPublicAiStatus, parseJsonSuggestion } from '../services/aiService.js';

export const getAiStatus = (req, res) => res.status(200).json({
  success: true,
  data: getPublicAiStatus()
});

export const generateTaskDescription = async (req, res, next) => {
  try {
    const { title, context = '' } = req.body;
    const text = await generateAiText({
      systemPrompt: 'You are a concise project management assistant. Write a clear, actionable task description under 120 words. Return plain text only.',
      userPrompt: `Task title: ${title}\nAdditional context: ${context}`
    });
    return res.status(200).json({
      success: true,
      data: { description: text, requiresConfirmation: true }
    });
  } catch (error) {
    return next(error);
  }
};

export const breakdownProject = async (req, res, next) => {
  try {
    const { projectName, goal } = req.body;
    const raw = await generateAiText({
      systemPrompt: 'Return ONLY a JSON array of 4 to 6 objects with keys: title (string, <=80 chars), description (string, <=300 chars), priority (low|medium|high|urgent).',
      userPrompt: `Project: ${projectName}\nGoal: ${goal}`
    });
    const parsed = parseJsonSuggestion(raw, []);
    const tasks = Array.isArray(parsed)
      ? parsed.slice(0, 8).map((item) => ({
        title: String(item?.title || '').trim().slice(0, 100),
        description: String(item?.description || '').trim().slice(0, 1000),
        priority: ['low', 'medium', 'high', 'urgent'].includes(item?.priority) ? item.priority : 'medium'
      })).filter((t) => t.title && t.description)
      : [];

    return res.status(200).json({
      success: true,
      data: { suggestions: tasks, rawText: tasks.length === 0 ? raw : undefined, requiresConfirmation: true }
    });
  } catch (error) {
    return next(error);
  }
};

export const generateSubtasks = async (req, res, next) => {
  try {
    const { title, description = '' } = req.body;
    const raw = await generateAiText({
      systemPrompt: 'Return ONLY a JSON array of 3 to 5 concise subtask title strings.',
      userPrompt: `Task: ${title}\nDescription: ${description}`
    });
    const parsed = parseJsonSuggestion(raw, []);
    const subtasks = Array.isArray(parsed)
      ? parsed.slice(0, 8).map((s) => String(s).trim().slice(0, 100)).filter(Boolean)
      : [];
    return res.status(200).json({
      success: true,
      data: { subtasks, requiresConfirmation: true }
    });
  } catch (error) {
    return next(error);
  }
};

export const suggestPriorityAndDeadline = async (req, res, next) => {
  try {
    const { title, description = '' } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const raw = await generateAiText({
      systemPrompt: `Today is ${today}. Return ONLY a JSON object with keys: priority (low|medium|high|urgent), suggestedDueDate (YYYY-MM-DD or null), reason (concise string).`,
      userPrompt: `Task: ${title}\nDescription: ${description}`
    });
    const parsed = parseJsonSuggestion(raw, {});
    const priority = ['low', 'medium', 'high', 'urgent'].includes(parsed?.priority) ? parsed.priority : 'medium';
    const suggestedDueDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed?.suggestedDueDate || '') ? parsed.suggestedDueDate : null;
    return res.status(200).json({
      success: true,
      data: {
        priority,
        suggestedDueDate,
        reason: String(parsed?.reason || 'Based on task scope and urgency cues.'),
        requiresConfirmation: true
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const improveTask = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    const raw = await generateAiText({
      systemPrompt: 'Return ONLY a JSON object with keys: title (improved string <=100 chars), description (improved string <=1000 chars), notes (brief rationale).',
      userPrompt: `Current title: ${title}\nCurrent description: ${description}`
    });
    const parsed = parseJsonSuggestion(raw, {});
    return res.status(200).json({
      success: true,
      data: {
        title: String(parsed?.title || title).slice(0, 100),
        description: String(parsed?.description || description).slice(0, 1000),
        notes: String(parsed?.notes || 'Suggested clarity improvements.'),
        requiresConfirmation: true
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getProjectSummary = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    const membership = await getMembership(project.workspace, req.user._id);
    if (!membership) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const now = new Date();
    const [stats = {}] = await Task.aggregate([
      { $match: { project: new mongoose.Types.ObjectId(project._id) } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          urgent: { $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                { $and: [{ $ne: [{ $ifNull: ['$dueDate', null] }, null] }, { $lt: ['$dueDate', now] }, { $ne: ['$status', 'completed'] }] },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const total = stats.total || 0;
    const completed = stats.completed || 0;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const summaryText = `${project.name} is ${completionRate}% complete (${completed}/${total} tasks done), with ${stats.inProgress || 0} in progress, ${stats.urgent || 0} urgent, and ${stats.overdue || 0} overdue.`;

    return res.status(200).json({
      success: true,
      data: {
        projectId: project._id.toString(),
        projectName: project.name,
        completionRate,
        totalTasks: total,
        completedTasks: completed,
        inProgressTasks: stats.inProgress || 0,
        urgentTasks: stats.urgent || 0,
        overdueTasks: stats.overdue || 0,
        summary: summaryText
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getProductivityInsights = async (req, res, next) => {
  try {
    let match = { user: req.user._id };
    if (req.query.workspace) {
      if (!mongoose.isObjectIdOrHexString(req.query.workspace)) {
        return res.status(400).json({ success: false, message: 'Invalid workspace ID' });
      }
      const membership = await getMembership(req.query.workspace, req.user._id);
      if (!membership) {
        return res.status(404).json({ success: false, message: 'Workspace not found' });
      }
      match = { workspace: new mongoose.Types.ObjectId(req.query.workspace) };
    }

    const now = new Date();
    const [stats = {}] = await Task.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          todo: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          urgent: { $sum: { $cond: [{ $and: [{ $eq: ['$priority', 'urgent'] }, { $ne: ['$status', 'completed'] }] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                { $and: [{ $ne: [{ $ifNull: ['$dueDate', null] }, null] }, { $lt: ['$dueDate', now] }, { $ne: ['$status', 'completed'] }] },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const total = stats.total || 0;
    const completed = stats.completed || 0;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const insights = [];
    if (total === 0) {
      insights.push('No tasks found yet. Create your first task or project to unlock productivity trends.');
    } else {
      insights.push(`Overall completion rate is ${completionRate}% (${completed} of ${total} tasks completed).`);
      if ((stats.overdue || 0) > 0) {
        insights.push(`${stats.overdue} task(s) are overdue. Review and reschedule or prioritize them first.`);
      }
      if ((stats.urgent || 0) > 0) {
        insights.push(`${stats.urgent} open urgent task(s) need immediate focus.`);
      }
      if ((stats.inProgress || 0) > 5) {
        insights.push(`${stats.inProgress} tasks are simultaneously in progress — consider limiting work-in-progress to improve throughput.`);
      }
      if ((stats.overdue || 0) === 0 && (stats.urgent || 0) === 0) {
        insights.push('Great momentum — no overdue or open urgent tasks right now.');
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        completionRate,
        totalTasks: total,
        completedTasks: completed,
        todoTasks: stats.todo || 0,
        inProgressTasks: stats.inProgress || 0,
        urgentOpenTasks: stats.urgent || 0,
        overdueTasks: stats.overdue || 0,
        insights,
        aiProvider: getPublicAiStatus()
      }
    });
  } catch (error) {
    return next(error);
  }
};
