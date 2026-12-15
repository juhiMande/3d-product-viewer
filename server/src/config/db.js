import mongoose from 'mongoose';

let connecting = null;

// Safe to call on every request: serverless functions reuse the same
// connection while the instance is warm instead of opening a new one.
export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGO_URI is missing. Copy .env.example to .env and set it.');
  }
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    mongoose.set('strictQuery', true);
    connecting = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then(() => {
        const { host, name } = mongoose.connection;
        console.log(`MongoDB connected: ${host}/${name}`);
      })
      .finally(() => {
        connecting = null;
      });
  }
  await connecting;
}

export function dbState() {
  // 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState];
}
