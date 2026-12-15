import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import env from './config/env.js';
import { dbState } from './config/db.js';
import modelRoutes from './routes/models.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  // Render / Railway sit behind a proxy, needed so req.protocol is https there
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // the client lives on another domain and has to fetch the .glb files
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, cb) {
        // no origin = curl / Postman / server-to-server
        if (!origin || env.clientOrigins.includes('*') || env.clientOrigins.includes(origin)) {
          return cb(null, true);
        }
        cb(null, false);
      },
    })
  );

  app.use(express.json({ limit: '200kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan(env.isProd ? 'combined' : 'dev'));

  app.use(
    '/uploads',
    express.static(env.uploadDir, {
      immutable: true,
      maxAge: '30d',
      setHeaders(res, filePath) {
        if (filePath.endsWith('.glb')) res.setHeader('Content-Type', 'model/gltf-binary');
        if (filePath.endsWith('.gltf')) res.setHeader('Content-Type', 'model/gltf+json');
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', db: dbState(), storage: env.storage, uptime: Math.round(process.uptime()) });
  });

  app.use('/api/models', modelRoutes);
  app.use('/api/settings', settingsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
