import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import errorHandler from './middleware/errorHandler.js';
import { getAllowedOrigins } from './config/security.js';
import { parseTrustProxy } from './config/env.js';
import { createRequestOriginProtection } from './middleware/requestOrigin.js';
import { createSecurityHeaders } from './middleware/securityHeaders.js';
import { createRateLimiter, getDefaultRateLimitConfig } from './middleware/rateLimit.js';
import { rejectUnsafeQueryKeys } from './middleware/taskValidation.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

export const createApp = ({ rateLimits } = {}) => {
  const app = express();
  const allowedOrigins = getAllowedOrigins();
  const resolvedLimits = rateLimits || getDefaultRateLimitConfig();
  const loginLimiter = createRateLimiter(resolvedLimits.login);
  const registerLimiter = createRateLimiter(resolvedLimits.register);
  const forgotPasswordLimiter = createRateLimiter(resolvedLimits.forgotPassword);
  const resetPasswordLimiter = createRateLimiter(resolvedLimits.resetPassword);
  const apiLimiter = createRateLimiter(resolvedLimits.api);

  app.disable('x-powered-by');
  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY, process.env.NODE_ENV));

  app.use(createSecurityHeaders());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(createRequestOriginProtection(allowedOrigins));
  app.use(cors({
    origin: allowedOrigins,
    credentials: true
  }));
  app.use(rejectUnsafeQueryKeys);

  app.use('/api/auth', createAuthRoutes({
    loginLimiter,
    registerLimiter,
    forgotPasswordLimiter,
    resetPasswordLimiter,
    apiLimiter
  }));
  app.use('/api/tasks', apiLimiter, taskRoutes);
  app.use('/api/workspaces', apiLimiter, workspaceRoutes);
  app.use('/api/invitations', apiLimiter, invitationRoutes);
  app.use('/api/notifications', apiLimiter, notificationRoutes);
  app.use('/api/ai', apiLimiter, aiRoutes);
  app.use('/api/analytics', apiLimiter, analyticsRoutes);

  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running' });
  });

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: 'Route not found'
    });
  });

  app.use(errorHandler);

  return app;
};

export default createApp;
