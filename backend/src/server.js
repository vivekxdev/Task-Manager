import dotenv from 'dotenv';

import connectDB from './config/db.js';
import { createApp } from './app.js';

dotenv.config();

await connectDB();

const app = createApp();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  server.close(() => process.exit(1));
});

export default app;