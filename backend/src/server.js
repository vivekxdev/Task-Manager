import http from 'node:http';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import connectDB from './config/db.js';
import { validateEnv } from './config/env.js';
import { createApp } from './app.js';
import { closeSocketServer, initSocketServer } from './realtime/socketServer.js';
import { startReminderScheduler, stopReminderScheduler } from './services/reminderService.js';

dotenv.config();

try {
  validateEnv();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

await connectDB();

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

if (process.env.NODE_ENV !== 'test') {
  startReminderScheduler();
}

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

let shuttingDown = false;
const shutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Starting graceful shutdown...`);

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();

  try {
    stopReminderScheduler();
    await closeSocketServer();
    await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(exitCode);
  } catch (err) {
    console.error(`Shutdown error: ${err.message}`);
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('unhandledRejection', (err, _promise) => {
  console.error(`Unhandled rejection: ${err?.message || err}`);
  shutdown('unhandledRejection', 1);
});

export default app;
