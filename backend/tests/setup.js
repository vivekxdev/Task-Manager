import mongoose from 'mongoose';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'taskflow-pro-test-secret';
process.env.JWT_EXPIRE = '1h';
process.env.JWT_COOKIE_EXPIRE = '1';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/taskflow_test_not_production';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: {
      version: '7.0.14',
      downloadDir: join(tmpdir(), 'taskflow-pro-mongodb-binaries')
    },
    instance: { dbName: 'taskflow_pro_test' }
  });
  process.env.MONGO_URI = mongoServer.getUri('taskflow_pro_test');
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all(
    Object.values(mongoose.connection.models).map((model) => model.init())
  );
});

afterEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
  vi.restoreAllMocks();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
