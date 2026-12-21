import { Router } from 'express';
import { body } from 'express-validator';

import * as user from '@/controllers/user';
import { authenticate, requireRole } from '@/middlewares/auth';
import { handle, validate } from '@/middlewares/errors';
import {
  emailRule,
  isFree,
  mongoId,
  pageRules,
  passwordRule,
} from '@/routes/v1/rules';

const router = Router();
const admin = requireRole('admin');

router.use(authenticate);

router
  .route('/current')
  .get(handle(user.getCurrentUser))
  .put(
    body('username')
      .optional()
      .trim()
      .matches(/^[\w-]{3,20}$/)
      .withMessage(
        'Username must be 3 to 20 letters, numbers, dashes or underscores',
      )
      .bail()
      .custom(isFree('username')),
    emailRule().optional().bail().custom(isFree('email')),
    passwordRule().optional(),
    passwordRule('current_password').optional(),
    body(['first_name', 'last_name'])
      .optional()
      .trim()
      .isLength({ max: 20 })
      .withMessage('Name must be at most 20 characters'),
    body([...user.SOCIAL_LINKS])
      .optional({ values: 'falsy' })
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Enter a full URL, starting with https://')
      .isLength({ max: 100 })
      .withMessage('URL must be at most 100 characters'),
    validate,
    handle(user.updateCurrentUser),
  )
  .delete(handle(user.deleteCurrentUser));

router.get('/', admin, pageRules, validate, handle(user.getAllUsers));
router
  .route('/:userId')
  .all(admin, mongoId('userId'), validate)
  .get(handle(user.getUser))
  .delete(handle(user.deleteUser));

export default router;
