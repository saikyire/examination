import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { isDBReady } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/authRoutes.js';
import { studentRouter } from './routes/studentRoutes.js';
import { adminRouter } from './routes/adminRoutes.js';
import { publicExamRouter } from './routes/publicExamRoutes.js';

export const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/ready', (_req, res) => {
  if (!isDBReady()) {
    res.status(503).json({ status: 'not_ready', db: 'disconnected' });
    return;
  }
  res.json({ status: 'ready', db: 'connected', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/public', publicExamRouter);
app.use('/api', studentRouter);
app.use('/api/admin', adminRouter);

if (env.APP_MODE === 'lan') {
  const clientDist = path.resolve(process.cwd(), '../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
}

app.use(errorHandler);
