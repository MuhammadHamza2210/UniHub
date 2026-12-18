// UniHub BUKC API server. In production it also serves the built React app from ../client/dist.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DB_PATH, SERVER_DIR } from './db.js';
import { optionalAuth } from './auth.js';
import { HttpError } from './util.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import meRoutes from './routes/me.js';
import organiserRoutes from './routes/organiser.js';
import adminRoutes from './routes/admin.js';
import labRoutes from './routes/lab.js';

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_DIST = process.env.CLIENT_DIST || path.resolve(SERVER_DIR, '../client/dist');
const DEV_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);

const app = express();
app.disable('x-powered-by');
app.set('etag', false);

// The Vite proxy makes CORS unnecessary in dev; this only helps if the client calls :4000 directly.
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && DEV_ORIGINS.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

const api = express.Router();
api.use(express.json({ limit: '100kb' }));
api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
api.use(optionalAuth);
api.get('/health', (_req, res) => res.json({ ok: true }));
api.use('/auth', authRoutes);
api.use('/me', meRoutes);
api.use('/organiser', organiserRoutes);
api.use('/admin', adminRoutes);
api.use('/lab', labRoutes);
api.use('/', eventRoutes); // /events..., /announcements
api.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use('/api', api);

// Built frontend with SPA fallback (any non-/api GET returns index.html).
if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use(express.static(CLIENT_DIST, { index: 'index.html', maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    // `root` keeps the dotfile check relative to dist (the project lives under ".spyder-py3").
    res.sendFile('index.html', { root: CLIENT_DIST });
  });
}

// Errors: always `{ error }` in plain English.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

app.listen(PORT, (err) => {
  if (err) {
    console.error(`[server] Could not start on port ${PORT}: ${err.message}`);
    process.exit(1);
  }
  const ui = fs.existsSync(CLIENT_DIST) ? ` (serving ${CLIENT_DIST})` : '';
  console.log(`[server] UniHub BUKC API on http://localhost:${PORT}${ui}`);
  console.log(`[server] Database: ${DB_PATH}`);
});
