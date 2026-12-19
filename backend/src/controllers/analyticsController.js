import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import { getMembership } from './taskController.js';

export const getAnalyticsOverview = async (req, res, next) => {
  try {
    let taskMatch = { user: req.user._id };
    let projectMatch = { createdBy: req.user._id, isArchived: false };

    if (req.query.workspace) {
      if (!mongoose.isObjectIdOrHexString(req.query.workspace)) {
        return res.status(400).json({ success: false, message: 'Invalid workspace ID' });
      }
      const membership = await getMembership(req.query.workspace, req.user._id);
      if (!membership) {
        return res.status(404).json({ success: false, message: 'Workspace not found' });
      }
      const wsObjectId = new mongoose.Types.ObjectId(req.query.workspace);
      taskMatch = { workspace: wsObjectId };
      projectMatch = { workspace: wsObjectId, isArchived: false };
    }

    const rawDays = Number(req.query.days);
    const rangeDays = [7, 14, 30, 90].includes(rawDays) ? rawDays : 7;

    const now = new Date();
    const rangeStart = new Date(now);
    rangeStart.setUTCHours(0, 0, 0, 0);
    rangeStart.setUTCDate(rangeStart.getUTCDate() - (rangeDays - 1));

    const [
      [summaryRaw = {}],
      projectDocs,
      projectAgg,
      workloadAgg,
      overdueTasksList,
      trendAgg
    ] = await Promise.all([
      Task.aggregate([
        { $match: taskMatch },
        {
          $group: {
            _id: null,
            totalTasks: { $sum: 1 },
            todoTasks: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
            inProgressTasks: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
            completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            low: { $sum: { $cond: [{ $eq: ['$priority', 'low'] }, 1, 0] } },
            medium: { $sum: { $cond: [{ $eq: ['$priority', 'medium'] }, 1, 0] } },
            high: { $sum: { $cond: [{ $eq: ['$priority', 'high'] }, 1, 0] } },
            urgent: { $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] } },
            urgentOpen: {
              $sum: { $cond: [{ $and: [{ $eq: ['$priority', 'urgent'] }, { $ne: ['$status', 'completed'] }] }, 1, 0] }
            },
            overdueTasks: {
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
      ]),
      Project.find(projectMatch).select('_id name status').sort({ updatedAt: -1 }).limit(20).lean(),
      Task.aggregate([
        { $match: { ...taskMatch, project: { $ne: null } } },
        {
          $group: {
            _id: '$project',
            totalTasks: { $sum: 1 },
            completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }
          }
        }
      ]),
      Task.aggregate([
        { $match: taskMatch },
        {
          $group: {
            _id: { $ifNull: ['$assignee', '$user'] },
            assignedTasks: { $sum: 1 },
            completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }
          }
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'member'
          }
        },
        {
          $project: {
            _id: 0,
            userId: { $toString: '$_id' },
            name: { $ifNull: [{ $arrayElemAt: ['$member.name', 0] }, 'Unknown'] },
            assignedTasks: 1,
            completedTasks: 1,
            openTasks: { $subtract: ['$assignedTasks', '$completedTasks'] }
          }
        },
        { $sort: { assignedTasks: -1 } },
        { $limit: 12 }
      ]),
      Task.find({
        ...taskMatch,
        dueDate: { $ne: null, $lt: now },
        status: { $ne: 'completed' }
      })
        .select('_id title priority status dueDate')
        .sort({ dueDate: 1 })
        .limit(10)
        .lean(),
      Task.aggregate([
        {
          $match: {
            ...taskMatch,
            status: 'completed'
          }
        },
        {
          $addFields: {
            completionDate: { $ifNull: ['$completedAt', '$updatedAt'] }
          }
        },
        { $match: { completionDate: { $gte: rangeStart } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$completionDate' } },
            completed: { $sum: 1 }
          }
        }
      ])
    ]);

    const totalTasks = summaryRaw.totalTasks || 0;
    const completedTasks = summaryRaw.completedTasks || 0;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const projectStatsMap = new Map(projectAgg.map((p) => [p._id.toString(), p]));
    const projectProgress = projectDocs.map((proj) => {
      const s = projectStatsMap.get(proj._id.toString()) || { totalTasks: 0, completedTasks: 0 };
      return {
        id: proj._id.toString(),
        name: proj.name,
        status: proj.status,
        totalTasks: s.totalTasks,
        completedTasks: s.completedTasks,
        progress: s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0
      };
    });

    const trendMap = new Map(trendAgg.map((r) => [r._id, r.completed]));
    const completionTrend = [];
    for (let i = 0; i < rangeDays; i += 1) {
      const d = new Date(rangeStart);
      d.setUTCDate(rangeStart.getUTCDate() + i);
      const key = d.toISOString().split('T')[0];
      completionTrend.push({ date: key.slice(5), completed: trendMap.get(key) || 0 });
    }

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalTasks,
          todoTasks: summaryRaw.todoTasks || 0,
          inProgressTasks: summaryRaw.inProgressTasks || 0,
          completedTasks,
          overdueTasks: summaryRaw.overdueTasks || 0,
          urgentOpenTasks: summaryRaw.urgentOpen || 0,
          completionRate
        },
        statusDistribution: [
          { name: 'To Do', value: summaryRaw.todoTasks || 0 },
          { name: 'In Progress', value: summaryRaw.inProgressTasks || 0 },
          { name: 'Completed', value: completedTasks }
        ],
        priorityDistribution: [
          { name: 'Low', value: summaryRaw.low || 0 },
          { name: 'Medium', value: summaryRaw.medium || 0 },
          { name: 'High', value: summaryRaw.high || 0 },
          { name: 'Urgent', value: summaryRaw.urgent || 0 }
        ],
        projectProgress,
        workloadDistribution: workloadAgg,
        overdueTasksList: overdueTasksList.map((t) => ({
          id: t._id.toString(),
          title: t.title,
          priority: t.priority,
          status: t.status,
          dueDate: t.dueDate
        })),
        completionTrend
      }
    });
  } catch (error) {
    return next(error);
  }
};
