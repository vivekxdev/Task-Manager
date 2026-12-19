import http from 'node:http';
import dotenv from 'dotenv';

import connectDB from './config/db.js';
import { validateEnv } from './config/env.js';
import { createApp } from './app.js';
import { closeSocketServer, initSocketServer } from './realtime/socketServer.js';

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

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

process.on('unhandledRejection', (err, _promise) => {
  console.log(`Error: ${err.message}`);
  closeSocketServer().finally(() => {
    server.close(() => process.exit(1));
  });
});

export default app;
