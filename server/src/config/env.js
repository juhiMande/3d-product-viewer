import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 50) * 1024 * 1024,
  uploadDir: process.env.UPLOAD_DIR || path.join(root, 'uploads'),
  isProd: process.env.NODE_ENV === 'production',
  // On Vercel the filesystem is read-only, so files go to Vercel Blob instead.
  // Having the token set is what switches the mode.
  storage: process.env.BLOB_READ_WRITE_TOKEN ? 'blob' : 'disk',
};

export default env;
