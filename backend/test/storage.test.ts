import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PNG } from './helpers';

const NAME = '0b9f6a4e-1c2d-4e5f-8a7b-9c0d1e2f3a4b.png';
const send = vi.spyOn(S3Client.prototype, 'send');
const reply = (value: unknown) =>
  send.mockImplementationOnce(async () => value as never);
const fail = (name: string) =>
  send.mockImplementationOnce(async () => {
    throw Object.assign(new Error(name), { name });
  });
const lastInput = () => send.mock.calls.at(-1)?.[0].input;

describe('S3 storage', () => {
  let storage: typeof import('@/lib/storage');

  beforeEach(async () => {
    vi.stubEnv('STORAGE_DRIVER', 's3');
    vi.stubEnv('UPLOADS_BUCKET', 'test-bucket');
    vi.resetModules();
    send.mockReset();
    storage = await import('@/lib/storage');
  });

  it('uploads under a random name with the detected type', async () => {
    reply({});
    const image = await storage.saveImage(PNG);
    expect(image.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    expect(lastInput()).toMatchObject({
      Bucket: 'test-bucket',
      Key: `uploads/${image.publicId}`,
      ContentType: 'image/png',
    });
  });

  it('deletes valid names only and ignores failures', async () => {
    fail('AccessDenied');
    await storage.deleteImages([NAME, '../secret']);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('serves images through the app', async () => {
    const app = express()
      .use('/uploads', (await import('@/routes/uploads')).default)
      .use((await import('@/middlewares/errors')).errorHandler);
    const get = (name: string) => request(app).get(`/uploads/${name}`);

    reply({ Body: Readable.from([PNG]) });
    const ok = await get(NAME);
    expect(ok.status).toBe(200);
    expect(ok.headers['content-type']).toBe('image/png');

    fail('NoSuchKey');
    expect((await get(NAME)).status).toBe(404);
    fail('AccessDenied');
    expect((await get(NAME)).status).toBe(500);
    expect((await get('..%2Fsecret.png')).status).toBe(404);
  });
});
