import { MulterError } from 'multer';
import { validationResult } from 'express-validator';
import { Error as MongooseError } from 'mongoose';

import { ApiError, badRequest, notFound } from '@/lib/errors';
import { logger } from '@/lib/winston';

import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
  Response,
} from 'express';

/** Send errors from an async controller to the error handler. */
export const handle =
  (
    controller: (req: Request, res: Response) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    controller(req, res).catch(next);
  };

/** Stop with 400 when any validation rule before it failed. */
export const validate: RequestHandler = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  // Never echo the submitted value: it can be a password
  const safe = Object.fromEntries(
    Object.entries(errors.mapped()).map(([field, error]) => [
      field,
      { type: 'field', path: field, msg: error.msg },
    ]),
  );
  res.status(400).json({ code: 'ValidationError', errors: safe });
};

export const routeNotFound: RequestHandler = (_req, _res, next) =>
  next(notFound('Route not found'));

const toApiError = (err: unknown): ApiError | null => {
  if (err instanceof ApiError) return err;
  if (err instanceof MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? new ApiError(413, 'ValidationError', 'File size must be less than 2MB')
      : badRequest(err.message);
  }
  if (err instanceof MongooseError.ValidationError) {
    return new ApiError(400, 'ValidationError', err.message);
  }
  // body-parser and similar libraries attach a 4xx status
  const status = (err as { status?: number })?.status;
  if (status && status >= 400 && status < 500) {
    return new ApiError(status, 'BadRequest', 'Invalid request');
  }
  return null;
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const known = toApiError(err);
  if (known) {
    res.status(known.status).json({ code: known.code, message: known.message });
    return;
  }

  logger.error('Unhandled error', {
    method: req.method,
    path: req.path,
    err: err instanceof Error ? err.stack : String(err),
  });
  res
    .status(500)
    .json({ code: 'ServerError', message: 'Internal server error' });
};
