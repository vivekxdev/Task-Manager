import express from 'express';
import { protect } from '../middleware/auth.js';
import { requireWorkspaceMember, requireWorkspaceRole } from '../middleware/workspaceAuth.js';
import { validateRequest } from '../middleware/taskValidation.js';
import {
  createInvitationValidation,
  createProjectValidation,
  createWorkspaceValidation,
  invitationIdParam,
  listProjectsValidation,
  memberUserIdParam,
  projectIdParam,
  updateMemberRoleValidation,
  updateProjectValidation,
  updateWorkspaceValidation,
  workspaceIdParam
} from '../middleware/workspaceValidation.js';
import {
  archiveWorkspace,
  createWorkspace,
  getWorkspace,
  listMembers,
  listWorkspaces,
  removeMember,
  setDefaultWorkspace,
  updateMemberRole,
  updateWorkspace
} from '../controllers/workspaceController.js';
import {
  createInvitation,
  listWorkspaceInvitations,
  revokeInvitation
} from '../controllers/invitationController.js';
import {
  archiveProject,
  createProject,
  getProject,
  listProjects,
  updateProject
} from '../controllers/projectController.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(listWorkspaces)
  .post(createWorkspaceValidation, validateRequest, createWorkspace);

router.route('/:workspaceId')
  .get(workspaceIdParam, validateRequest, requireWorkspaceMember, getWorkspace)
  .put(
    workspaceIdParam,
    updateWorkspaceValidation,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin'),
    updateWorkspace
  )
  .delete(
    workspaceIdParam,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin'),
    archiveWorkspace
  );

router.post(
  '/:workspaceId/default',
  workspaceIdParam,
  validateRequest,
  requireWorkspaceMember,
  setDefaultWorkspace
);

router.get(
  '/:workspaceId/members',
  workspaceIdParam,
  validateRequest,
  requireWorkspaceMember,
  listMembers
);

router.put(
  '/:workspaceId/members/:userId',
  workspaceIdParam,
  memberUserIdParam,
  updateMemberRoleValidation,
  validateRequest,
  requireWorkspaceMember,
  requireWorkspaceRole('admin'),
  updateMemberRole
);

router.delete(
  '/:workspaceId/members/:userId',
  workspaceIdParam,
  memberUserIdParam,
  validateRequest,
  requireWorkspaceMember,
  removeMember
);

router.route('/:workspaceId/invitations')
  .get(
    workspaceIdParam,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin', 'manager'),
    listWorkspaceInvitations
  )
  .post(
    workspaceIdParam,
    createInvitationValidation,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin', 'manager'),
    createInvitation
  );

router.delete(
  '/:workspaceId/invitations/:invitationId',
  workspaceIdParam,
  invitationIdParam,
  validateRequest,
  requireWorkspaceMember,
  requireWorkspaceRole('admin', 'manager'),
  revokeInvitation
);

router.route('/:workspaceId/projects')
  .get(
    workspaceIdParam,
    listProjectsValidation,
    validateRequest,
    requireWorkspaceMember,
    listProjects
  )
  .post(
    workspaceIdParam,
    createProjectValidation,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin', 'manager'),
    createProject
  );

router.route('/:workspaceId/projects/:projectId')
  .get(
    workspaceIdParam,
    projectIdParam,
    validateRequest,
    requireWorkspaceMember,
    getProject
  )
  .put(
    workspaceIdParam,
    projectIdParam,
    updateProjectValidation,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin', 'manager'),
    updateProject
  )
  .delete(
    workspaceIdParam,
    projectIdParam,
    validateRequest,
    requireWorkspaceMember,
    requireWorkspaceRole('admin', 'manager'),
    archiveProject
  );

export default router;
