import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import config from '@/config';
import { isDatabaseReady } from '@/lib/mongoose';
import { errorHandler, routeNotFound } from '@/middlewares/errors';
import httpLogger from '@/middlewares/httpLogger';
import uploadRoutes from '@/routes/uploads';
import v1Routes from '@/routes/v1';

const app = express();

app.set('trust proxy', 1); // one proxy in front (NGINX), so req.ip is the real client

// Probes come first: no logging, rate limit or parsing
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});
// Redis is only a cache, so the app is ready without it
app.get('/api/ready', (_req, res) => {
  const ready = isDatabaseReady();
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not ready' });
});

app.use(httpLogger);
app.use(helmet());
app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
app.use(compression());
app.use('/uploads', uploadRoutes, routeNotFound);

app.use(
  rateLimit({
    windowMs: 60_000,
    limit: config.RATE_LIMIT_PER_MINUTE,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { code: 'BadRequest', message: 'Too many requests, slow down' },
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/api/v1', v1Routes);

app.use(routeNotFound);
app.use(errorHandler);

export default app;
