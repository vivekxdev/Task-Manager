import express from 'express';
import {
  getTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  getDashboardStats
} from '../controllers/taskController.js';
import { protect } from '../middleware/auth.js';
import {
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

export default router;