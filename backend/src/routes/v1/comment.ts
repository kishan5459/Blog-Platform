import { Router } from 'express';
import { body } from 'express-validator';

import * as comment from '@/controllers/comment';
import { authenticate, requireRole } from '@/middlewares/auth';
import { handle, validate } from '@/middlewares/errors';
import { mongoId, pageRules } from '@/routes/v1/rules';

const router = Router();

router.get(
  '/',
  authenticate,
  requireRole('admin'),
  pageRules,
  validate,
  handle(comment.getComments),
);
router.get('/blog/:slug', handle(comment.getCommentsByBlog));
router.post(
  '/blog/:blogId',
  authenticate,
  mongoId('blogId'),
  body('content')
    .isString()
    .withMessage('Content is required')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Content is required')
    .isLength({ max: 1000 })
    .withMessage('Content must be less than 1000 characters'),
  validate,
  handle(comment.createComment),
);
router.delete(
  '/:commentId',
  authenticate,
  mongoId('commentId'),
  validate,
  handle(comment.deleteComment),
);

export default router;
