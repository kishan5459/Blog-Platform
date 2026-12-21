import { Router } from 'express';
import { body, query } from 'express-validator';
import multer from 'multer';

import * as blog from '@/controllers/blog';
import { isEmptyHtml } from '@/lib/sanitize';
import { MAX_IMAGE_BYTES } from '@/lib/storage';
import { authenticate, optionalAuth, requireRole } from '@/middlewares/auth';
import { handle, validate } from '@/middlewares/errors';
import { mongoId, pageRules } from '@/routes/v1/rules';

const router = Router();

const upload = multer({ limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } });
const admin = [authenticate, requireRole('admin')];

const listRules = [
  ...pageRules,
  query('status')
    .optional()
    .isIn(['all', 'draft', 'published'])
    .withMessage('Status must be all, draft or published'),
  validate,
];

const title = () =>
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ max: 180 })
    .withMessage('Title must be less than 180 characters');
const content = () =>
  body('content')
    .isString()
    .withMessage('Content is required')
    .bail()
    .custom((value: string) => !isEmptyHtml(value))
    .withMessage('Content is required');
const status = () =>
  body('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be draft or published');

router.get('/', optionalAuth, listRules, handle(blog.getAllBlogs));
router.get(
  '/user/:userId',
  optionalAuth,
  mongoId('userId'),
  listRules,
  handle(blog.getBlogsByUser),
);
router.get('/:slug', optionalAuth, handle(blog.getBlogBySlug));
router.post('/:slug/view', handle(blog.countView));

router.post(
  '/',
  admin,
  upload.single('banner_image'),
  title(),
  content(),
  status(),
  validate,
  handle(blog.createBlog),
);
router.put(
  '/:slug',
  admin,
  upload.single('banner_image'),
  title().optional(),
  content().optional(),
  status(),
  validate,
  handle(blog.updateBlog),
);
router.delete(
  '/:blogId',
  admin,
  mongoId('blogId'),
  validate,
  handle(blog.deleteBlog),
);

export default router;
