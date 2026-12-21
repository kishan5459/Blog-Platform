import jwt from 'jsonwebtoken';

import config from '@/config';

interface Payload {
  userId: string;
}

export const generateAccessToken = (userId: string) =>
  jwt.sign({ userId }, config.JWT_ACCESS_SECRET, {
    expiresIn: config.ACCESS_TOKEN_EXPIRY,
    subject: 'accessApi',
  });

export const generateRefreshToken = (userId: string) => {
  const token = jwt.sign({ userId }, config.JWT_REFRESH_SECRET, {
    expiresIn: config.REFRESH_TOKEN_EXPIRY,
    subject: 'refreshToken',
    jwtid: crypto.randomUUID(), // two logins in the same second must not share a token
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, expiresAt: new Date(exp * 1000) };
};

export const verifyAccessToken = (token: string) =>
  jwt.verify(token, config.JWT_ACCESS_SECRET, {
    subject: 'accessApi',
  }) as unknown as Payload;

export const verifyRefreshToken = (token: string) =>
  jwt.verify(token, config.JWT_REFRESH_SECRET, {
    subject: 'refreshToken',
  }) as unknown as Payload;
