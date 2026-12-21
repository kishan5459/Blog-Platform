import { Router } from 'express';

import Subscriber from '@/models/subscriber';
import { handle, validate } from '@/middlewares/errors';
import authRoutes from '@/routes/v1/auth';
import blogRoutes from '@/routes/v1/blog';
import commentRoutes from '@/routes/v1/comment';
import likeRoutes from '@/routes/v1/like';
import { emailRule } from '@/routes/v1/rules';
import userRoutes from '@/routes/v1/user';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ message: 'API is live', status: 'ok', version: '1.0.0' });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/likes', likeRoutes);
router.use('/blogs', blogRoutes);
router.use('/comments', commentRoutes);

// Same answer for a new and an existing address, so it does not reveal who subscribed
router.post(
  '/newsletter',
  emailRule(),
  validate,
  handle(async (req, res) => {
    const email = req.body.email.toLowerCase();
    await Subscriber.updateOne({ email }, { email }, { upsert: true });
    res.status(201).json({ message: 'Thanks for subscribing!' });
  }),
);

export default router;
