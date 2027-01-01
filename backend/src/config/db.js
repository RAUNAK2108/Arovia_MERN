import mongoose from 'mongoose';
import { env } from './env.js';

let connected = false;

export async function connectDatabase(uri) {
  if (connected) return mongoose.connection;
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri || env.MONGODB_URI);
  connected = true;
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (!connected) return;
  await mongoose.disconnect();
  connected = false;
}
