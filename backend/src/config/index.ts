import dotenv from 'dotenv';

import type ms from 'ms';

dotenv.config({ quiet: true } as dotenv.DotenvConfigOptions);

const env = process.env;

const list = (value?: string) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const config = {
  PORT: Number(env.PORT) || 3000,
  NODE_ENV: env.NODE_ENV || 'development',
  LOG_LEVEL: env.LOG_LEVEL || 'info',

  MONGO_URI: env.MONGO_URI || '',
  MONGO_DB_NAME: env.MONGO_DB_NAME || 'blog-db',
  REDIS_URL: env.REDIS_URL || '',

  JWT_ACCESS_SECRET: env.JWT_ACCESS_SECRET || '',
  JWT_REFRESH_SECRET: env.JWT_REFRESH_SECRET || '',
  ACCESS_TOKEN_EXPIRY: (env.ACCESS_TOKEN_EXPIRY || '1h') as ms.StringValue,
  REFRESH_TOKEN_EXPIRY: (env.REFRESH_TOKEN_EXPIRY || '1w') as ms.StringValue,
  // Secure cookies need HTTPS; set COOKIE_SECURE=false to run a production build over plain HTTP
  COOKIE_SECURE: env.COOKIE_SECURE
    ? env.COOKIE_SECURE === 'true'
    : env.NODE_ENV === 'production',

  CORS_ORIGINS: list(env.CORS_ORIGINS),
  // Only these addresses may register as an admin (MAIL_HR is the old name)
  ADMIN_EMAILS: list(env.ADMIN_EMAILS || env.MAIL_HR).map((email) =>
    email.toLowerCase(),
  ),

  RATE_LIMIT_PER_MINUTE: Number(env.RATE_LIMIT_PER_MINUTE) || 300,
  AUTH_RATE_LIMIT: Number(env.AUTH_RATE_LIMIT) || 20,

  // Banner images: "local" writes to disk, "s3" uses the instance role
  STORAGE_DRIVER: env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
  UPLOAD_DIR: env.UPLOAD_DIR || 'uploads',
  AWS_REGION: env.AWS_REGION || 'ap-south-1',
  UPLOADS_BUCKET: env.UPLOADS_BUCKET || '',

  // Optional log shipping
  LOGTAIL_SOURCE_TOKEN: env.LOGTAIL_SOURCE_TOKEN || '',
  LOGTAIL_INGESTING_HOST: env.LOGTAIL_INGESTING_HOST || '',

  defaultResLimit: 20,
  defaultResOffset: 0,
};

const REQUIRED = [
  'MONGO_URI',
  'REDIS_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
] as const;

/** Fail at startup, not on the first request, when a required setting is missing. */
export const assertConfig = () => {
  const missing = REQUIRED.filter((key) => !config[key]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
};

export default config;
