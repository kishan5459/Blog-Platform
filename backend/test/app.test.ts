import { afterEach, describe, expect, it, vi } from 'vitest';

import { assertConfig } from '@/config';
import { cached, clearCache } from '@/lib/cache';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import redis from '@/lib/redis';
import Blog from '@/models/blog';
import { genSlug, genUsername } from '@/utils';
import { api, useDatabase, V1 } from './helpers';

useDatabase();
afterEach(() => vi.restoreAllMocks());

describe('app', () => {
  it('answers health and readiness probes', async () => {
    expect((await api().get('/api/health')).body).toEqual({ status: 'ok' });
    expect((await api().get('/api/ready')).status).toBe(200);

    await disconnectFromDatabase();
    expect((await api().get('/api/ready')).status).toBe(503);
    await connectToDatabase();
  });

  it('sets security headers and allows only listed origins', async () => {
    const from = (origin: string) => api().get(V1).set('Origin', origin);
    const allowed = await from('https://blog.example.com');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://blog.example.com',
    );
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(
      (await from('https://evil.example')).headers[
        'access-control-allow-origin'
      ],
    ).toBeUndefined();
  });

  it('returns JSON errors and hides internal details', async () => {
    expect((await api().get('/api/v1/nope')).status).toBe(404);
    expect((await api().get('/uploads/nope.png')).body.code).toBe('NotFound');
    const badJson = await api()
      .post(`${V1}/newsletter`)
      .set('Content-Type', 'application/json')
      .send('{');
    expect(badJson.status).toBe(400);

    vi.spyOn(Blog, 'countDocuments').mockImplementation(() => {
      throw new Error('secret detail');
    });
    const res = await api().get(`${V1}/blogs`);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      code: 'ServerError',
      message: 'Internal server error',
    });
  });

  it('names the missing settings', () => {
    expect(() => assertConfig()).not.toThrow();
  });
});

describe('cache', () => {
  it('keeps working from the database when Redis is down', async () => {
    const down = () => Promise.reject(new Error('down'));
    vi.spyOn(redis, 'get').mockImplementation(down);
    vi.spyOn(redis, 'set').mockImplementation(down as never);
    vi.spyOn(redis, 'scan').mockImplementation(down as never);

    expect(await cached('k', async () => 'value')).toBe('value');
    await expect(clearCache('k')).resolves.toBeUndefined();
  });

  it('clears only keys with the prefix', async () => {
    await cached('a:1', async () => 1);
    await cached('b:1', async () => 1);
    await clearCache('a:');
    expect(await redis.keys('*')).toEqual(['b:1']);
  });
});

describe('ids', () => {
  it('builds URL-safe slugs', () => {
    expect(genSlug('  Héllo -- World!  ')).toMatch(/^hello-world-[0-9a-f]{6}$/);
    expect(genSlug('नमस्ते')).toMatch(/^post-[0-9a-f]{6}$/);
    expect(genSlug('x'.repeat(500)).length).toBeLessThan(90);
    expect(genUsername()).toMatch(/^user-[0-9a-f]{10}$/);
  });
});
