import { clearCache } from '@/lib/cache';
import { notFound } from '@/lib/errors';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';

import type { Request, Response } from 'express';

type Target = 'blog' | 'comment';

const isDuplicateKey = (err: unknown) =>
  (err as { code?: number })?.code === 11000;

const changeCount = async (target: Target, id: string, by: 0 | 1 | -1) => {
  const update = { $inc: { likesCount: by } };
  const options = { returnDocument: 'after', timestamps: false } as const;
  const doc =
    target === 'blog'
      ? await Blog.findByIdAndUpdate(id, update, options).select('likesCount')
      : await Comment.findByIdAndUpdate(id, update, options).select(
          'likesCount',
        );
  await clearCache('blogs:', 'comments:');
  return doc?.likesCount ?? 0;
};

const keyOf = (target: Target, id: string) =>
  target === 'blog' ? { blogId: id } : { commentId: id };

/** Liking twice, or unliking twice, changes nothing the second time. */
export const like = (target: Target) => async (req: Request, res: Response) => {
  const { id } = req.params;
  const exists =
    target === 'blog'
      ? await Blog.exists({ _id: id, status: 'published' })
      : await Comment.exists({ _id: id });
  if (!exists) throw notFound(`The ${target} was not found`);

  let added: 0 | 1 = 1;
  try {
    await Like.create({ userId: req.userId, ...keyOf(target, id) });
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    added = 0;
  }
  res.json({ liked: true, likesCount: await changeCount(target, id, added) });
};

export const unlike =
  (target: Target) => async (req: Request, res: Response) => {
    const { id } = req.params;
    const { deletedCount } = await Like.deleteOne({
      userId: req.userId,
      ...keyOf(target, id),
    });
    res.json({
      liked: false,
      likesCount: await changeCount(target, id, deletedCount ? -1 : 0),
    });
  };

/** Everything the current user has liked, so the UI can mark it. */
export const getMyLikes = async (req: Request, res: Response) => {
  const likes = await Like.find({ userId: req.userId }).lean();
  res.json({
    blogs: likes.flatMap(({ blogId }) => (blogId ? [blogId] : [])),
    comments: likes.flatMap(({ commentId }) => (commentId ? [commentId] : [])),
  });
};
