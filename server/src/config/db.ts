import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean | void> } | null = null;
let dbMode: 'atlas' | 'memory' | 'disconnected' = 'disconnected';

export function getDbMode(): string {
  return dbMode;
}

export async function connectDB(): Promise<void> {
  const hasRealUri =
    Boolean(env.MONGODB_URI) &&
    !env.MONGODB_URI.includes('<username>') &&
    !env.MONGODB_URI.includes('<cluster>');

  if (hasRealUri && !env.USE_IN_MEMORY_DB) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 8000,
      });
      dbMode = 'atlas';
      logger.info('DB', `Connected to MongoDB (${mongoose.connection.name})`);
      return;
    } catch (err) {
      if (env.NODE_ENV === 'production') {
        throw err;
      }
      console.warn('[DB] Primary MongoDB connection failed, falling back to in-memory MongoDB for dev:', (err as Error).message);
    }
  }

  // Local dev/test in-memory MongoDB fallback so 2dsphere geo queries work out-of-the-box without external cluster
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const instance = await MongoMemoryServer.create();
  memoryServer = instance;
  const uri = instance.getUri();
  await mongoose.connect(uri);
  dbMode = 'memory';
  logger.info('DB', 'Connected to in-memory MongoDB instance');
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  dbMode = 'disconnected';
}

