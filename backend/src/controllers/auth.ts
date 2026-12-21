import bcrypt from 'bcrypt';

import config from '@/config';
import { forbidden, unauthorized } from '@/lib/errors';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '@/lib/jwt';
import { logger } from '@/lib/winston';
import Token from '@/models/token';
import User from '@/models/user';
import { genUsername } from '@/utils';

import type { CookieOptions, Request, Response } from 'express';
import type { IUser } from '@/models/user';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: config.COOKIE_SECURE,
  sameSite: 'strict',
};

// Compared when the email is unknown, so both failures take the same time
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const startSession = async (
  res: Response,
  status: number,
  user: { _id: unknown } & Pick<IUser, 'username' | 'email' | 'role'>,
) => {
  const userId = String(user._id);
  const { token, expiresAt } = generateRefreshToken(userId);
  await Token.create({ token, userId, expiresAt });

  res
    .status(status)
    .cookie('refreshToken', token, { ...cookieOptions, expires: expiresAt })
    .json({
      user: { username: user.username, email: user.email, role: user.role },
      accessToken: generateAccessToken(userId),
    });
};

export const register = async (req: Request, res: Response) => {
  const { email, password, role = 'user' } = req.body;

  if (role === 'admin' && !config.ADMIN_EMAILS.includes(email.toLowerCase())) {
    throw forbidden('You cannot register as an admin');
  }

  const user = await User.create({
    username: genUsername(),
    email,
    password,
    role,
  });
  logger.info('User registered', { userId: user.id, role });
  await startSession(res, 201, user);
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() })
    .select('username email password role')
    .lean();

  const matches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !matches) {
    throw unauthorized('User email or password is invalid');
  }

  logger.info('User logged in', { userId: String(user._id) });
  await startSession(res, 200, user);
};

export const refreshToken = async (req: Request, res: Response) => {
  const token = String(req.cookies.refreshToken ?? '');

  let userId: string;
  try {
    userId = verifyRefreshToken(token).userId;
  } catch {
    throw unauthorized('Please log in again');
  }
  if (!(await Token.exists({ token }))) {
    throw unauthorized('Please log in again');
  }
  res.json({ accessToken: generateAccessToken(userId) });
};

/** Works without a valid access token, so an expired session can still log out. */
export const logout = async (req: Request, res: Response) => {
  const token = req.cookies.refreshToken;
  if (token) await Token.deleteOne({ token: String(token) });
  res.clearCookie('refreshToken', cookieOptions).sendStatus(204);
};
