import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { ensureDbConnected } from './config/db.js';

export function createApp() {
  const app = express();

  const rawOrigins = [
    process.env.CLIENT_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    'http://localhost:5173',
    'http://localhost:8888',
  ]
    .filter(Boolean)
    .join(',');

  const allowedOrigins = rawOrigins
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (
          allowedOrigins.length === 0 ||
          allowedOrigins.includes(normalized) ||
          normalized.endsWith('.netlify.app')
        ) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  // Normalize Netlify Functions paths (/.netlify/functions/api/...) and rewritten /api paths
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      if (!rest || rest === '/') {
        req.url = '/api';
      } else if (rest.startsWith('?')) {
        req.url = `/api${rest}`;
      } else if (rest === '/api' || rest.startsWith('/api/') || rest.startsWith('/api?')) {
        req.url = rest;
      } else {
        req.url = `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
      }
    } else if (!req.url.startsWith('/api/') && req.url !== '/api' && !req.url.startsWith('/api?')) {
      if (req.url === '/' || req.url.startsWith('/?')) {
        req.url = `/api${req.url === '/' ? '' : req.url.slice(1)}`;
      } else {
        req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
      }
    }
    next();
  });

  // Pre-parse buffered JSON requests from serverless-http (Express 5 + Node 22 marks ServerlessRequest complete)
  app.use((req, res, next) => {
    if (Buffer.isBuffer(req.body)) {
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (ct.includes('application/json')) {
        const raw = req.body.toString('utf8').trim();
        if (!raw) {
          req.body = {};
          return next();
        }
        try {
          req.body = JSON.parse(raw);
          return next();
        } catch {
          return res.status(400).json({ message: 'Invalid JSON request body.' });
        }
      }
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));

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

  app.get('/api/health', async (_req, res) => {
    let dbError = null;
    if (mongoose.connection.readyState !== 1 && (process.env.MONGODB_URI || process.env.MONGO_URI)) {
      try {
        await ensureDbConnected();
      } catch (err) {
        dbError = err.message;
      }
    }

    res.json({
      ok: true,
      service: 'shareshelf-api',
      platform: 'netlify-functions',
      dbConnected: mongoose.connection.readyState === 1,
      ...(dbError ? { dbError } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  // Lazily ensure MongoDB Atlas connection for serverless Netlify Function invocations
  app.use('/api', async (req, res, next) => {
    if (mongoose.connection.readyState === 1) {
      return next();
    }
    if (!process.env.MONGODB_URI && !process.env.MONGO_URI) {
      if (req.path === '/stats' || req.path.startsWith('/items')) {
        return res.status(503).json({
          message: 'MONGODB_URI environment variable is not configured on the server.',
        });
      }
      return next();
    }
    try {
      await ensureDbConnected();
      return next();
    } catch (err) {
      console.error('[db] Connection failed for request:', req.originalUrl, err.message);
      return res.status(503).json({
        message: 'Database connection unavailable. Please verify MONGODB_URI and MongoDB Atlas Network Access.',
      });
    }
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
      return res.status(400).json({ message: 'Uploaded image must be smaller than 2 MB.' });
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
    if (err.message === 'Origin not allowed by CORS') {
      return res.status(403).json({ message: err.message });
    }
    res.status(err.status || 500).json({ message: err.message || 'Internal server error.' });
  });

  return app;
}
