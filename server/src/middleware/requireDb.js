import mongoose from 'mongoose';
import { HttpError } from '../utils/httpError.js';

// Mongoose buffers queries while disconnected, which makes requests hang.
// Failing fast with 503 is easier to debug from the frontend.
export function requireDb(_req, _res, next) {
  if (mongoose.connection.readyState !== 1) {
    return next(new HttpError(503, 'Database is not connected'));
  }
  next();
}
