import User from '@/models/user';
import { forbidden, unauthorized } from '@/lib/errors';
import { verifyAccessToken } from '@/lib/jwt';

import type { Request, RequestHandler } from 'express';
import type { IUser } from '@/models/user';

const identify = async (req: Request, header: string) => {
  let userId: string;
  try {
    userId = verifyAccessToken(header.replace(/^Bearer /, '')).userId;
  } catch {
    throw unauthorized('Access token is invalid or expired');
  }

  // The role comes from the database, so a removed user or admin loses access at once
  const user = await User.findById(userId).select('role').lean();
  if (!user) throw unauthorized('Account no longer exists');

  req.userId = userId;
  req.userRole = user.role;
};

/** Require a valid access token. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.headers.authorization) {
      throw unauthorized('Access denied, no token provided');
    }
    await identify(req, req.headers.authorization);
    next();
  } catch (err) {
    next(err);
  }
};

/** Identify the user when a token is sent, but let anonymous readers through. */
export const optionalAuth: RequestHandler = (req, res, next) =>
  req.headers.authorization ? authenticate(req, res, next) : next();

export const requireRole =
  (role: IUser['role']): RequestHandler =>
  (req, _res, next) =>
    next(
      req.userRole === role
        ? undefined
        : forbidden('Access denied, insufficient permissions'),
    );
