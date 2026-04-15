import mongoose from 'mongoose';

let connected = false;

/**
 * Connect once; safe to call multiple times.
 * Set `MONGODB_URI` in the environment (e.g. mongodb://localhost:27017/research-assistant).
 */
export async function connectMongoose(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (connected) {
    return mongoose;
  }
  if (!uri || uri.trim() === '') {
    throw new Error('MONGODB_URI is not set');
  }
  await mongoose.connect(uri);
  connected = true;
  return mongoose;
}

export async function disconnectMongoose(): Promise<void> {
  if (!connected) {
    return;
  }
  await mongoose.disconnect();
  connected = false;
}

/** True when the default connection is ready for reads/writes. */
export function isMongooseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/** Call once at app startup when `MONGODB_URI` is set; no-op if unset. */
export async function connectMongooseIfConfigured(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return;
  await connectMongoose(uri);
}
