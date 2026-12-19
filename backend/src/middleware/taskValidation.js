import { body, param, query, validationResult } from 'express-validator';
import {
  DEFAULT_TASK_LIMIT,
  editableTaskFields,
  MAX_TASK_LIMIT,
  MAX_TASK_SEARCH_LENGTH,
  sortableTaskFields
} from '../utils/taskFields.js';

const taskBody = body().custom((value) => (
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length > 0 &&
  Object.keys(value).every((field) => editableTaskFields.includes(field))
)).withMessage('Request must contain only editable task fields');

const titleField = (optional = false) => {
  const field = body('title');
  if (optional) field.optional();
  return field
    .isString().withMessage('title must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('title is required')
    .bail()
    .isLength({ max: 100 }).withMessage('title cannot exceed 100 characters');
};

const descriptionField = (optional = false) => {
  const field = body('description');
  if (optional) field.optional();
  return field
    .isString().withMessage('description must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('description is required')
    .bail()
    .isLength({ max: 1000 }).withMessage('description cannot exceed 1000 characters');
};

const statusField = body('status')
  .optional()
  .isIn(['todo', 'in_progress', 'completed'])
  .withMessage('status is invalid');

const priorityField = body('priority')
  .optional()
  .isIn(['low', 'medium', 'high', 'urgent'])
  .withMessage('priority is invalid');

const dueDateField = body('dueDate')
  .optional({ nullable: true })
  .isISO8601({ strict: true, strictSeparator: true })
  .withMessage('dueDate must be a valid ISO-8601 date');

const workspaceField = body('workspace')
  .optional({ nullable: true })
  .isMongoId()
  .withMessage('workspace must be a valid workspace ID');

const projectField = body('project')
  .optional({ nullable: true })
  .isMongoId()
  .withMessage('project must be a valid project ID');

const assigneeField = body('assignee')
  .optional({ nullable: true })
  .isMongoId()
  .withMessage('assignee must be a valid user ID');

const labelsField = body('labels')
  .optional()
  .isArray({ max: 10 })
  .withMessage('labels must be an array of up to 10 tags');

const labelItemField = body('labels.*')
  .optional()
  .isString()
  .withMessage('each label must be a string')
  .bail()
  .trim()
  .notEmpty()
  .withMessage('label cannot be empty')
  .bail()
  .isLength({ max: 30 })
  .withMessage('label cannot exceed 30 characters');

const parentTaskField = body('parentTask')
  .optional({ nullable: true })
  .isMongoId()
  .withMessage('parentTask must be a valid task ID');

const dependenciesField = body('dependencies')
  .optional()
  .isArray({ max: 20 })
  .withMessage('dependencies must be an array of up to 20 task IDs');

const dependencyItemField = body('dependencies.*')
  .optional()
  .isMongoId()
  .withMessage('each dependency must be a valid task ID');

const reminderAtField = body('reminderAt')
  .optional({ nullable: true })
  .isISO8601({ strict: true, strictSeparator: true })
  .withMessage('reminderAt must be a valid ISO-8601 date');

export const commentValidation = [
  body('content')
    .isString().withMessage('content must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('Comment content is required')
    .bail()
    .isLength({ max: 2000 }).withMessage('Comment cannot exceed 2000 characters')
];

export const commentIdValidation = [
  param('commentId').isMongoId().withMessage('commentId must be a valid comment ID')
];

export const attachmentIdValidation = [
  param('attachmentId').isMongoId().withMessage('attachmentId must be a valid attachment ID')
];

export const attachmentValidation = [
  body('publicId').isString().trim().notEmpty().isLength({ max: 200 }).withMessage('publicId is required'),
  body('url').isString().trim().notEmpty().isLength({ max: 1000 }).withMessage('url is required'),
  body('originalName').isString().trim().notEmpty().isLength({ max: 255 }).withMessage('originalName is required'),
  body('mimeType').optional().isString().trim().isLength({ max: 120 }),
  body('size').optional().isInt({ min: 0, max: 25 * 1024 * 1024 }).withMessage('size must be between 0 and 25MB')
];

const UNSAFE_QUERY_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const hasUnsafeQueryEntry = (obj) => {
  if (!obj || typeof obj !== 'object') {
    return false;
  }

  for (const [key, value] of Object.entries(obj)) {
    if (
      key.startsWith('$') ||
      key.includes('.') ||
      UNSAFE_QUERY_KEYS.has(key) ||
      (value !== null && typeof value === 'object' && !Array.isArray(value)) ||
      (Array.isArray(value) && value.some((item) => item !== null && typeof item === 'object'))
    ) {
      return true;
    }
  }

  return false;
};

export const rejectUnsafeQueryKeys = (req, res, next) => {
  if (hasUnsafeQueryEntry(req.query)) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: [{ field: 'query', message: 'Unsupported query parameter format' }]
    });
  }

  return next();
};

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(({ location, path, msg }) => ({
        field: path ? `${location}.${path}` : location,
        message: msg
      }))
    });
  }

  return next();
};

export const listTasksValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be a positive integer')
    .bail()
    .custom((value, { req }) => {
      const limit = Number(req.query.limit ?? DEFAULT_TASK_LIMIT);
      return Number.isSafeInteger(Number(value)) &&
        Number.isSafeInteger((Number(value) - 1) * limit);
    })
    .withMessage('page results in an unsupported offset'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: MAX_TASK_LIMIT })
    .withMessage(`limit must be an integer between 1 and ${MAX_TASK_LIMIT}`),
  query('search')
    .optional()
    .isString()
    .withMessage('search must be a string')
    .bail()
    .isLength({ max: MAX_TASK_SEARCH_LENGTH })
    .withMessage(`search cannot exceed ${MAX_TASK_SEARCH_LENGTH} characters`)
    .bail()
    .trim(),
  query('status')
    .optional()
    .isIn(['todo', 'in_progress', 'completed', 'pending'])
    .withMessage('status is invalid'),
  query('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('priority is invalid'),
  query('overdue')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('overdue must be true or false'),
  query('workspace')
    .optional()
    .isMongoId()
    .withMessage('workspace must be a valid workspace ID'),
  query('project')
    .optional()
    .isMongoId()
    .withMessage('project must be a valid project ID'),
  query('assignee')
    .optional()
    .isMongoId()
    .withMessage('assignee must be a valid user ID'),
  query('label')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 30 })
    .withMessage('label cannot exceed 30 characters'),
  query('sortBy')
    .optional()
    .isIn(sortableTaskFields)
    .withMessage('sortBy is not supported'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('sortOrder must be asc or desc')
];

export const taskIdValidation = [
  param('id').isMongoId().withMessage('id must be a valid task ID')
];

export const createTaskValidation = [
  taskBody,
  titleField(),
  descriptionField(),
  statusField,
  priorityField,
  dueDateField,
  workspaceField,
  projectField,
  assigneeField,
  labelsField,
  labelItemField,
  parentTaskField,
  dependenciesField,
  dependencyItemField,
  reminderAtField
];

export const updateTaskValidation = [
  taskBody,
  titleField(true),
  descriptionField(true),
  statusField,
  priorityField,
  dueDateField,
  workspaceField,
  projectField,
  assigneeField,
  labelsField,
  labelItemField,
  parentTaskField,
  dependenciesField,
  dependencyItemField,
  reminderAtField
];
