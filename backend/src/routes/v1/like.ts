import { Router } from 'express';

import { getMyLikes, like, unlike } from '@/controllers/like';
import { authenticate } from '@/middlewares/auth';
import { handle, validate } from '@/middlewares/errors';
import { mongoId } from '@/routes/v1/rules';

const router = Router();

router.use(authenticate);
router.get('/', handle(getMyLikes));

for (const target of ['blog', 'comment'] as const) {
  router
    .route(`/${target}/:id`)
    .all(mongoId('id'), validate)
    .post(handle(like(target)))
    .delete(handle(unlike(target)));
}

export default router;
