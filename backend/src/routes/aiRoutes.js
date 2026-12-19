import express from 'express';
import { body, param } from 'express-validator';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/taskValidation.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  breakdownProject,
  generateSubtasks,
  generateTaskDescription,
  getAiStatus,
  getProductivityInsights,
  getProjectSummary,
  improveTask,
  suggestPriorityAndDeadline
} from '../controllers/aiController.js';

const router = express.Router();
const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'AI request rate limit exceeded. Please wait a few minutes and try again.'
});

router.use(protect);

router.get('/status', getAiStatus);
router.get('/productivity-insights', getProductivityInsights);
router.get(
  '/project-summary/:projectId',
  [param('projectId').isMongoId().withMessage('projectId must be a valid project ID')],
  validateRequest,
  getProjectSummary
);

router.post(
  '/generate-description',
  aiLimiter,
  [
    body('title').isString().trim().notEmpty().isLength({ max: 100 }),
    body('context').optional().isString().trim().isLength({ max: 500 })
  ],
  validateRequest,
  generateTaskDescription
);

router.post(
  '/breakdown-project',
  aiLimiter,
  [
    body('projectName').isString().trim().notEmpty().isLength({ max: 100 }),
    body('goal').isString().trim().notEmpty().isLength({ max: 1000 })
  ],
  validateRequest,
  breakdownProject
);

router.post(
  '/generate-subtasks',
  aiLimiter,
  [
    body('title').isString().trim().notEmpty().isLength({ max: 100 }),
    body('description').optional().isString().trim().isLength({ max: 1000 })
  ],
  validateRequest,
  generateSubtasks
);

router.post(
  '/suggest-priority-deadline',
  aiLimiter,
  [
    body('title').isString().trim().notEmpty().isLength({ max: 100 }),
    body('description').optional().isString().trim().isLength({ max: 1000 })
  ],
  validateRequest,
  suggestPriorityAndDeadline
);

router.post(
  '/improve-task',
  aiLimiter,
  [
    body('title').isString().trim().notEmpty().isLength({ max: 100 }),
    body('description').isString().trim().notEmpty().isLength({ max: 1000 })
  ],
  validateRequest,
  improveTask
);

export default router;
