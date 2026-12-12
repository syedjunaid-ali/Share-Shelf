import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { UPLOADS_DIR } from './middleware/upload.js';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Ensure all JSON error responses consistently expose both `message` and `error` strings
  app.use((_req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 400 && body && typeof body === 'object' && !Array.isArray(body)) {
        const msg =
          typeof body.message === 'string'
            ? body.message
            : typeof body.error === 'string'
              ? body.error
              : body.error?.message || 'Request failed.';
        return originalJson({ ...body, message: msg, error: msg });
      }
      return originalJson(body);
    };
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'shareshelf-api',
      dbConnected: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', authRoutes); // also exposes /api/users/:id cleanly
  app.use('/api', itemRoutes); // exposes /api/stats, /api/items, /api/uploads
  app.use('/api/requests', requestRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Uploaded image must be smaller than 5 MB.' });
    }
    if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({ message: 'Invalid JSON request body.' });
    }
    if (err.name === 'ValidationError') {
      const firstErr = Object.values(err.errors || {})[0];
      return res.status(400).json({ message: firstErr?.message || 'Validation failed.' });
    }
    if (err.name === 'MongoServerSelectionError' || err.name === 'MongoNetworkError') {
      return res.status(503).json({ message: 'Database connection error. Please try again shortly.' });
    }
    res.status(err.status || 500).json({ message: err.message || 'Internal server error.' });
  });

  return app;
}
