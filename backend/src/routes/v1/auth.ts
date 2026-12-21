import { Router } from 'express';
import { body } from 'express-validator';
import { rateLimit } from 'express-rate-limit';

import config from '@/config';
import * as auth from '@/controllers/auth';
import { handle, validate } from '@/middlewares/errors';
import { emailRule, isFree, passwordRule } from '@/routes/v1/rules';

const router = Router();

// Slows down password guessing; successful logins do not count
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.AUTH_RATE_LIMIT,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    code: 'BadRequest',
    message: 'Too many attempts, please try again later',
  },
});

router.post(
  '/register',
  authLimiter,
  emailRule().bail().custom(isFree('email')),
  passwordRule(),
  body('role')
    .optional()
    .isIn(['admin', 'user'])
    .withMessage('Role must be either admin or user'),
  validate,
  handle(auth.register),
);
router.post(
  '/login',
  authLimiter,
  emailRule(),
  passwordRule(),
  validate,
  handle(auth.login),
);
router.post('/refresh-token', handle(auth.refreshToken));
router.post('/logout', handle(auth.logout));

export default router;
