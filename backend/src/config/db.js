import mongoose from 'mongoose';
import { seedIfEmpty } from '../seed/seedData.js';

function attachConnectionListeners() {
  if (globalThis.__shareshelfDbListenersAttached) return;
  globalThis.__shareshelfDbListenersAttached = true;

  mongoose.connection.on('error', (err) => {
    console.error('[db] MongoDB runtime error:', err.message);
    globalThis.__shareshelfDbPromise = null;
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected.');
    globalThis.__shareshelfDbPromise = null;
  });
}

/**
 * Connects Mongoose to MongoDB Atlas (cached across serverless invocations).
 */
export async function connectDB(uri = process.env.MONGODB_URI || process.env.MONGO_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!uri) {
    throw new Error('MONGODB_URI is not set in environment variables.');
  }

  if (!globalThis.__shareshelfDbPromise) {
    mongoose.set('strictQuery', true);
    attachConnectionListeners();
    globalThis.__shareshelfDbPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 10000,
      })
      .catch((err) => {
        globalThis.__shareshelfDbPromise = null;
        throw err;
      });
  }

  await globalThis.__shareshelfDbPromise;
  return mongoose.connection;
}

/**
 * Ensures MongoDB is connected and optionally seeds sample data once per cold start.
 */
export async function ensureDbConnected() {
  await connectDB();

  if (process.env.AUTO_SEED !== 'false') {
    if (!globalThis.__shareshelfSeedPromise) {
      globalThis.__shareshelfSeedPromise = seedIfEmpty().catch((err) => {
        globalThis.__shareshelfSeedPromise = null;
        console.warn('[seed] Auto-seed skipped:', err.message);
      });
    }
    await globalThis.__shareshelfSeedPromise;
  }

  return mongoose.connection;
}
