import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import { ensurePersonalWorkspace } from '../services/workspaceService.js';

dotenv.config();

const run = async () => {
  await connectDB();
  const users = await User.find({});
  let migrated = 0;

  for (const user of users) {
    await ensurePersonalWorkspace(user);
    migrated += 1;
  }

  console.log(`P1 migration complete. Processed ${migrated} user(s).`);
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(`P1 migration failed: ${error.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
