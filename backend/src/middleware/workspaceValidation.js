import { body, param, query } from 'express-validator';
import { WORKSPACE_ROLES } from '../models/WorkspaceMembership.js';
import { PROJECT_STATUSES } from '../models/Project.js';

export const workspaceIdParam = [
  param('workspaceId').isMongoId().withMessage('workspaceId must be a valid workspace ID')
];

export const memberUserIdParam = [
  param('userId').isMongoId().withMessage('userId must be a valid user ID')
];

export const invitationIdParam = [
  param('invitationId').isMongoId().withMessage('invitationId must be a valid invitation ID')
];

export const projectIdParam = [
  param('projectId').isMongoId().withMessage('projectId must be a valid project ID')
];

export const createWorkspaceValidation = [
  body('name')
    .isString().withMessage('name must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('Workspace name is required')
    .bail()
    .isLength({ max: 80 }).withMessage('Workspace name cannot exceed 80 characters'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string')
    .bail()
    .trim()
    .isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
];

export const updateWorkspaceValidation = [
  body('name')
    .optional()
    .isString().withMessage('name must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('Workspace name cannot be empty')
    .bail()
    .isLength({ max: 80 }).withMessage('Workspace name cannot exceed 80 characters'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string')
    .bail()
    .trim()
    .isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
];

export const updateMemberRoleValidation = [
  body('role')
    .isIn(WORKSPACE_ROLES)
    .withMessage('role must be admin, manager, or member')
];

export const createInvitationValidation = [
  body('email')
    .isString().withMessage('email must be a string')
    .bail()
    .trim()
    .isEmail().withMessage('A valid email is required'),
  body('role')
    .optional()
    .isIn(WORKSPACE_ROLES)
    .withMessage('role must be admin, manager, or member')
];

export const listProjectsValidation = [
  query('status')
    .optional()
    .isIn(PROJECT_STATUSES)
    .withMessage('status is invalid'),
  query('includeArchived')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('includeArchived must be true or false')
];

export const createProjectValidation = [
  body('name')
    .isString().withMessage('name must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('Project name is required')
    .bail()
    .isLength({ max: 100 }).withMessage('Project name cannot exceed 100 characters'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string')
    .bail()
    .trim()
    .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('status')
    .optional()
    .isIn(PROJECT_STATUSES)
    .withMessage('status is invalid'),
  body('deadline')
    .optional({ nullable: true })
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('deadline must be a valid ISO-8601 date'),
  body('members')
    .optional()
    .isArray().withMessage('members must be an array'),
  body('members.*')
    .optional()
    .isMongoId().withMessage('Each member ID must be a valid user ID')
];

export const updateProjectValidation = [
  body('name')
    .optional()
    .isString().withMessage('name must be a string')
    .bail()
    .trim()
    .notEmpty().withMessage('Project name cannot be empty')
    .bail()
    .isLength({ max: 100 }).withMessage('Project name cannot exceed 100 characters'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string')
    .bail()
    .trim()
    .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('status')
    .optional()
    .isIn(PROJECT_STATUSES)
    .withMessage('status is invalid'),
  body('deadline')
    .optional({ nullable: true })
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('deadline must be a valid ISO-8601 date'),
  body('members')
    .optional()
    .isArray().withMessage('members must be an array'),
  body('members.*')
    .optional()
    .isMongoId().withMessage('Each member ID must be a valid user ID')
];
