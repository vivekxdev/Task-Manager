import express from 'express';
import { param } from 'express-validator';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/taskValidation.js';
import {
  getNotificationPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences
} from '../controllers/notificationController.js';

const router = express.Router();

router.use(protect);

router.get('/', listNotifications);
router.post('/read-all', markAllNotificationsRead);
router.route('/preferences')
  .get(getNotificationPreferences)
  .put(updateNotificationPreferences);
router.post(
  '/:id/read',
  [param('id').isMongoId().withMessage('id must be a valid notification ID')],
  validateRequest,
  markNotificationRead
);

export default router;
