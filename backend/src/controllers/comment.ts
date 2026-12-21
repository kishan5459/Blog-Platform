import { cached, clearCache } from '@/lib/cache';
import { forbidden, notFound } from '@/lib/errors';
import { logger } from '@/lib/winston';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';
import { pagination } from '@/utils/pagination';

import type { Request, Response } from 'express';

const USER_FIELDS = 'username firstName lastName';

const changeCount = (blogId: unknown, by: 1 | -1) =>
  Blog.updateOne(
    { _id: blogId },
    { $inc: { commentsCount: by } },
    { timestamps: false },
  );

export const createComment = async (req: Request, res: Response) => {
  const { blogId } = req.params;
  if (!(await Blog.exists({ _id: blogId, status: 'published' }))) {
    throw notFound('Blog not found');
  }

  const comment = await Comment.create({
    blog: blogId,
    user: req.userId,
    content: req.body.content,
  });
  await changeCount(blogId, 1);
  await clearCache('blogs:', 'comments:');

  logger.info('Comment created', { commentId: comment.id, blogId });
  res.status(201).json({
    comment: await comment.populate('user', USER_FIELDS),
  });
};

/** All comments, newest first (admin). */
export const getComments = async (req: Request, res: Response) => {
  const { limit, offset } = pagination(req);

  const page = await cached(`comments:list:${limit}:${offset}`, async () => {
    const [total, comments] = await Promise.all([
      Comment.countDocuments(),
      Comment.find()
        .select('-__v')
        .populate('blog', 'banner.url title slug')
        .populate('user', USER_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
    ]);
    return { total, comments };
  });

  res.json({ limit, offset, ...page });
};

export const getCommentsByBlog = async (req: Request, res: Response) => {
  const { slug } = req.params;

  const comments = await cached(`comments:blog:${slug}`, async () => {
    const blog = await Blog.exists({ slug, status: 'published' });
    if (!blog) return null;
    return Comment.find({ blog: blog._id })
      .select('-__v')
      .populate('user', USER_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .lean();
  });
  if (!comments) throw notFound('Blog not found');

  res.json({ comments });
};

export const deleteComment = async (req: Request, res: Response) => {
  const { commentId } = req.params;
  const comment = await Comment.findById(commentId).select('user blog').lean();
  if (!comment) throw notFound('Comment not found');

  const isOwner = String(comment.user) === req.userId;
  if (!isOwner && req.userRole !== 'admin') {
    throw forbidden('Access denied, insufficient permissions');
  }

  await Comment.deleteOne({ _id: commentId });
  await Like.deleteMany({ commentId });
  await changeCount(comment.blog, -1);
  await clearCache('blogs:', 'comments:');

  logger.info('Comment deleted', { commentId });
  res.sendStatus(204);
};
