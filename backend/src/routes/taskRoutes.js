import express from 'express';
import {
  getTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  getDashboardStats
} from '../controllers/taskController.js';
import {
  addAttachment,
  addComment,
  deleteAttachment,
  deleteComment,
  getAttachmentSignature,
  listActivities,
  listComments,
  listSubtasks
} from '../controllers/taskCollaborationController.js';
import { protect } from '../middleware/auth.js';
import {
  attachmentIdValidation,
  attachmentValidation,
  commentIdValidation,
  commentValidation,
  createTaskValidation,
  listTasksValidation,
  taskIdValidation,
  updateTaskValidation,
  validateRequest
} from '../middleware/taskValidation.js';

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboardStats);
router.route('/')
  .get(listTasksValidation, validateRequest, getTasks)
  .post(createTaskValidation, validateRequest, createTask);
router.route('/:id')
  .get(taskIdValidation, validateRequest, getTask)
  .put(taskIdValidation, updateTaskValidation, validateRequest, updateTask)
  .delete(taskIdValidation, validateRequest, deleteTask);

router.get('/:id/subtasks', taskIdValidation, validateRequest, listSubtasks);
router.get('/:id/activities', taskIdValidation, validateRequest, listActivities);
router.route('/:id/comments')
  .get(taskIdValidation, validateRequest, listComments)
  .post(taskIdValidation, commentValidation, validateRequest, addComment);
router.delete(
  '/:id/comments/:commentId',
  taskIdValidation,
  commentIdValidation,
  validateRequest,
  deleteComment
);
router.post(
  '/:id/attachments/signature',
  taskIdValidation,
  validateRequest,
  getAttachmentSignature
);
router.route('/:id/attachments')
  .post(taskIdValidation, attachmentValidation, validateRequest, addAttachment);
router.delete(
  '/:id/attachments/:attachmentId',
  taskIdValidation,
  attachmentIdValidation,
  validateRequest,
  deleteAttachment
);

export default router;
