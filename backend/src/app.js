import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import errorHandler from './middleware/errorHandler.js';
import { getAllowedOrigins } from './config/security.js';
import { createRequestOriginProtection } from './middleware/requestOrigin.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

export const createApp = () => {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use(express.json());
  app.use(cookieParser());
  app.use(createRequestOriginProtection(allowedOrigins));
  app.use(cors({
    origin: allowedOrigins,
    credentials: true
  }));

  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);

  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running' });
  });

  app.use(errorHandler);

  return app;
};

export default createApp;
