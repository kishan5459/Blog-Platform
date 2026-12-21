import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { imageSize } from 'image-size';

import config from '@/config';
import { ApiError } from '@/lib/errors';
import { logger } from '@/lib/winston';

import type { Readable } from 'node:stream';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const UPLOAD_DIR = path.resolve(config.UPLOAD_DIR);

const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};
const FILE_NAME = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

const s3 = new S3Client({ region: config.AWS_REGION });
const objectOf = (name: string) => ({
  Bucket: config.UPLOADS_BUCKET,
  Key: `uploads/${name}`,
});

/** Read type and size from the file content, never from the name the client sent. */
const inspectImage = (buffer: Buffer) => {
  try {
    const { type, width, height } = imageSize(buffer);
    if (type && TYPES[type]) return { type, width, height };
  } catch {
    // not an image: handled below
  }
  throw new ApiError(
    400,
    'ValidationError',
    'Banner must be a PNG, JPEG or WebP image',
  );
};

export const saveImage = async (buffer: Buffer) => {
  const { type, width, height } = inspectImage(buffer);
  const name = `${randomUUID()}.${type}`;

  if (config.STORAGE_DRIVER === 's3') {
    await s3.send(
      new PutObjectCommand({
        ...objectOf(name),
        Body: buffer,
        ContentType: TYPES[type],
      }),
    );
  } else {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), buffer);
  }
  return { publicId: name, url: `/uploads/${name}`, width, height };
};

/** Best effort: a leftover file must not make a delete request fail. */
export const deleteImages = async (names: string[]) => {
  for (const name of names.filter((item) => FILE_NAME.test(item))) {
    try {
      if (config.STORAGE_DRIVER === 's3') {
        await s3.send(new DeleteObjectCommand(objectOf(name)));
      } else {
        await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
      }
    } catch (err) {
      logger.warn('Could not delete image', { name, err: String(err) });
    }
  }
};

/** Open an image stored in S3; null when the name is invalid or the object is missing. */
export const openS3Image = async (name: string) => {
  if (!FILE_NAME.test(name)) return null;
  try {
    const { Body } = await s3.send(new GetObjectCommand(objectOf(name)));
    return {
      body: Body as Readable,
      contentType: TYPES[name.split('.')[1]],
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'NoSuchKey') return null;
    throw err;
  }
};
