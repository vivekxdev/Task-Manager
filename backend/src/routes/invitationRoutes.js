import express from 'express';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/taskValidation.js';
import { invitationIdParam } from '../middleware/workspaceValidation.js';
import {
  acceptInvitation,
  listMyInvitations,
  rejectInvitation
} from '../controllers/invitationController.js';

const router = express.Router();

router.use(protect);

router.get('/', listMyInvitations);
router.post('/:invitationId/accept', invitationIdParam, validateRequest, acceptInvitation);
router.post('/:invitationId/reject', invitationIdParam, validateRequest, rejectInvitation);

export default router;
