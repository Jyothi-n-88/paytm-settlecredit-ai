import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env or root .env if present (without overriding AI Studio runtime Secrets)
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function isPlaceholderUri(uri) {
  if (!uri || typeof uri !== 'string') return true;
  const trimmed = uri.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes('cluster0.xxxxx.mongodb.net') ||
    trimmed.includes('<cluster>') ||
    trimmed.includes('<username>') ||
    trimmed === 'MY_MONGO_URI' ||
    trimmed === 'MY_MONGODB_URI'
  );
}

function resolveMongoUri() {
  const candidates = [
    { name: 'MONGO_URI', value: process.env.MONGO_URI },
    { name: 'MONGODB_URI', value: process.env.MONGODB_URI },
  ];

  const valid = candidates.find((c) => c.value && !isPlaceholderUri(c.value));
  if (valid) return valid;

  const presentPlaceholder = candidates.find((c) => c.value && c.value.trim());
  if (presentPlaceholder) {
    throw new Error(
      `Secret ${presentPlaceholder.name} contains a placeholder Atlas host (cluster0.xxxxx.mongodb.net). Please update ${presentPlaceholder.name} in Settings -> Secrets with your real MongoDB Atlas connection string.`
    );
  }

  throw new Error(
    'MongoDB connection URI is missing. Please set MONGO_URI (or MONGODB_URI) in Settings -> Secrets.'
  );
}

export async function connectDB() {
  const { name: secretName, value: uri } = resolveMongoUri();

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(
      `[MongoDB] Connected via ${secretName} to host: ${conn.connection.host} (db: ${conn.connection.name})`
    );
    return conn.connection;
  } catch (error) {
    console.warn(`[MongoDB] Connection attempt via ${secretName} failed: ${error.message}`);
    throw error;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[MongoDB] Disconnected cleanly.');
  }
}
