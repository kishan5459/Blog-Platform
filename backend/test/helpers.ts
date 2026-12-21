import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';

import app from '@/app';
import config from '@/config';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import redis from '@/lib/redis';
import { UPLOAD_DIR } from '@/lib/storage';

export const api = () => request(app);
export const V1 = '/api/v1';
export const PASSWORD = 'correct-horse';

// A valid 1x1 PNG
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Connect once per file and start every test with an empty database and cache. */
export const useDatabase = () => {
  beforeAll(async () => {
    if (!config.MONGO_DB_NAME.endsWith('_test')) {
      throw new Error(
        'Refusing to run tests on a database not ending in _test',
      );
    }
    await connectToDatabase();
    await redis.connect();
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });
  beforeEach(async () => {
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.deleteMany({})),
    );
    await redis.flushdb();
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectFromDatabase();
    redis.disconnect();
    await fs.rm(UPLOAD_DIR, { recursive: true, force: true });
  });
};

export const signUp = async (email = 'user@example.com', role = 'user') => {
  const res = await api()
    .post(`${V1}/auth/register`)
    .send({ email, password: PASSWORD, role });
  return {
    auth: { Authorization: `Bearer ${res.body.accessToken}` },
    cookie: String(res.headers['set-cookie']).split(';')[0],
    user: res.body.user,
  };
};
export const signUpAdmin = () => signUp('admin@example.com', 'admin');

type Auth = { Authorization: string };

export const createBlog = async (
  auth: Auth,
  fields: { title?: string; content?: string; status?: string } = {},
) => {
  const res = await api()
    .post(`${V1}/blogs`)
    .set(auth)
    .field('title', fields.title ?? 'Hello World')
    .field('content', fields.content ?? '<p>Some content</p>')
    .field('status', fields.status ?? 'published')
    .attach('banner_image', PNG, 'banner.png');
  return res.body.blog;
};
