import Task from '../models/Task.js';
import {
  DEFAULT_TASK_LIMIT,
  DEFAULT_TASK_PAGE,
  MAX_TASK_LIMIT,
  pickEditableTaskFields,
  sortableTaskFields
} from '../utils/taskFields.js';

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getTasks = async (req, res, next) => {
  try {
    const {
      search,
      status,
      priority,
      overdue,
      sortBy,
      sortOrder,
      page = DEFAULT_TASK_PAGE,
      limit = DEFAULT_TASK_LIMIT
    } = req.query;

    const query = { user: req.user.id };
    const searchTerm = typeof search === 'string' ? search.trim() : '';

    if (searchTerm) {
      const literalSearch = escapeRegExp(searchTerm);
      query.$or = [
        { title: { $regex: literalSearch, $options: 'i' } },
        { description: { $regex: literalSearch, $options: 'i' } }
      ];
    }

    if (status === 'pending') {
      query.status = { $in: ['todo', 'in_progress'] };
    } else if (status) {
      query.status = status;
    }

    if (priority) {
      query.priority = priority;
    }

    if (overdue === 'true') {
      const now = new Date();
      if (query.status === 'completed') {
        query._id = { $in: [] };
      } else {
        query.dueDate = { $ne: null, $lt: now };
        if (!query.status) {
          query.status = { $ne: 'completed' };
        }
      }
    } else if (overdue === 'false') {
      const now = new Date();
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { dueDate: null },
            { dueDate: { $gte: now } },
            { status: 'completed' }
          ]
        }
      ];
    }

    const sortField = sortBy || 'createdAt';
    const sortDirection = sortOrder || (sortBy ? 'asc' : 'desc');
    const sortOptions = {
      [sortableTaskFields.includes(sortField) ? sortField : 'createdAt']: sortDirection === 'asc' ? 1 : -1
    };
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const skip = (pageNum - 1) * limitNum;

    if (
      !Number.isSafeInteger(pageNum) ||
      pageNum < 1 ||
      !Number.isSafeInteger(limitNum) ||
      limitNum < 1 ||
      limitNum > MAX_TASK_LIMIT ||
      !Number.isSafeInteger(skip)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'query.pagination', message: 'page and limit are invalid' }]
      });
    }

    const total = await Task.countDocuments(query);
    const tasks = await Task.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum);

    res.status(200).json({
      success: true,
      count: tasks.length,
      total,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      },
      data: tasks
    });
  } catch (error) {
    next(error);
  }
};

export const getTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user.id });

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    res.status(200).json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const task = await Task.create({
      ...pickEditableTaskFields(req.body),
      user: req.user.id
    });
    res.status(201).json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      pickEditableTaskFields(req.body),
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    res.status(200).json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user.id });

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    res.status(200).json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const getDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const [counts = {}] = await Task.aggregate([
      { $match: { user: req.user._id } },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          todoTasks: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
          inProgressTasks: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          pendingTasks: {
            $sum: { $cond: [{ $in: ['$status', ['todo', 'in_progress']] }, 1, 0] }
          },
          lowPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'low'] }, 1, 0] } },
          mediumPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'medium'] }, 1, 0] } },
          highPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'high'] }, 1, 0] } },
          urgentPriorityTasks: { $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] } },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: [{ $ifNull: ['$dueDate', null] }, null] },
                    { $lt: ['$dueDate', now] },
                    { $ne: ['$status', 'completed'] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const recentTasks = await Task.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        totalTasks: counts.totalTasks || 0,
        todoTasks: counts.todoTasks || 0,
        inProgressTasks: counts.inProgressTasks || 0,
        completedTasks: counts.completedTasks || 0,
        pendingTasks: counts.pendingTasks || 0,
        lowPriorityTasks: counts.lowPriorityTasks || 0,
        mediumPriorityTasks: counts.mediumPriorityTasks || 0,
        highPriorityTasks: counts.highPriorityTasks || 0,
        urgentPriorityTasks: counts.urgentPriorityTasks || 0,
        overdueTasks: counts.overdueTasks || 0,
        recentTasks
      }
    });
  } catch (error) {
    next(error);
  }
};