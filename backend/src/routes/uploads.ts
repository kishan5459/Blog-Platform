import express, { Router } from 'express';

import config from '@/config';
import { notFound } from '@/lib/errors';
import { openS3Image, UPLOAD_DIR } from '@/lib/storage';
import { handle } from '@/middlewares/errors';

const router = Router();

// File names are random and never reused, so browsers may keep them for a year
const CACHE = 'public, max-age=31536000, immutable';

if (config.STORAGE_DRIVER === 's3') {
  router.get(
    '/:name',
    handle(async (req, res) => {
      const image = await openS3Image(req.params.name);
      if (!image) throw notFound('Image not found');

      res.set({ 'Content-Type': image.contentType, 'Cache-Control': CACHE });
      image.body.on('error', () => res.destroy()).pipe(res);
    }),
  );
} else {
  router.use(
    express.static(UPLOAD_DIR, {
      index: false,
      setHeaders: (res) => res.setHeader('Cache-Control', CACHE),
    }),
  );
}

export default router;
