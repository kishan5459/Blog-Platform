import { logger } from '@/lib/winston';

import type { RequestHandler } from 'express';

/** One log line per request; health probes are skipped. */
const httpLogger: RequestHandler = (req, res, next) => {
  if (req.path === '/api/health' || req.path === '/api/ready') return next();

  const start = Date.now();
  res.on('finish', () => {
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode}`, {
      duration: Date.now() - start,
      ip: req.ip,
    });
  });
  next();
};

export default httpLogger;
