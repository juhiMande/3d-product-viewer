// Vercel entry point. Locally the server starts from src/index.js instead.
import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import env from '../src/config/env.js';

const app = createApp();

export default async function handler(req, res) {
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    // requireDb will answer 503, /api/health still responds
    console.error(`MongoDB connection failed: ${err.message}`);
  }
  return app(req, res);
}
