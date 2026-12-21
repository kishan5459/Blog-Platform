import { cached, clearCache } from '@/lib/cache';
import { badRequest, notFound } from '@/lib/errors';
import { sanitizeHtml } from '@/lib/sanitize';
import { deleteImages, saveImage } from '@/lib/storage';
import { logger } from '@/lib/winston';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';
import { pagination } from '@/utils/pagination';

import type { Request, Response } from 'express';
import type { IBlog } from '@/models/blog';

const AUTHOR_FIELDS = 'username firstName lastName socialLinks';

const isAdmin = (req: Request) => req.userRole === 'admin';

const listBlogs = async (req: Request, res: Response, author?: string) => {
  const { limit, offset } = pagination(req);
  // Drafts are listed only when an admin asks for them
  const status = isAdmin(req)
    ? String(req.query.status ?? 'published')
    : 'published';

  const filter = {
    ...(status !== 'all' && { status: status as IBlog['status'] }),
    ...(author && { author }),
  };
  const key = `blogs:list:${status}:${author ?? 'any'}:${limit}:${offset}`;

  const page = await cached(key, async () => {
    const [total, blogs] = await Promise.all([
      Blog.countDocuments(filter),
      Blog.find(filter)
        .select('-banner.publicId -__v')
        .populate('author', AUTHOR_FIELDS)
        .sort({ publishedAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
    ]);
    return { total, blogs };
  });

  res.json({ limit, offset, ...page });
};

export const getAllBlogs = (req: Request, res: Response) => listBlogs(req, res);

export const getBlogsByUser = (req: Request, res: Response) =>
  listBlogs(req, res, req.params.userId);

export const getBlogBySlug = async (req: Request, res: Response) => {
  const { slug } = req.params;
  const blog = await cached(`blogs:slug:${slug}`, () =>
    Blog.findOne({ slug })
      .select('-banner.publicId -__v')
      .populate('author', AUTHOR_FIELDS)
      .lean(),
  );

  // 404 rather than 403, so the existence of a draft is not revealed
  if (!blog || (blog.status === 'draft' && !isAdmin(req))) {
    throw notFound('Blog not found');
  }

  res.json({ blog });
};

/** Separate from reading, so refetching a post does not count as a view. */
export const countView = async (req: Request, res: Response) => {
  // timestamps: false keeps "last update" for real edits
  await Blog.updateOne(
    { slug: req.params.slug, status: 'published' },
    { $inc: { viewsCount: 1 } },
    { timestamps: false },
  );
  res.sendStatus(204);
};

export const createBlog = async (req: Request, res: Response) => {
  if (!req.file) throw badRequest('Blog banner is required');

  const { title, content, status } = req.body;
  const banner = await saveImage(req.file.buffer);

  const blog = await Blog.create({
    title,
    content: sanitizeHtml(content),
    status,
    banner,
    author: req.userId,
  });
  await clearCache('blogs:');

  logger.info('Blog created', { blogId: blog.id });
  res.status(201).json({ blog });
};

export const updateBlog = async (req: Request, res: Response) => {
  const blog = await Blog.findOne({ slug: req.params.slug });
  if (!blog) throw notFound('Blog not found');

  const { title, content, status } = req.body;
  if (title) blog.title = title;
  if (content) blog.content = sanitizeHtml(content);
  if (status) blog.status = status;

  const oldImage = blog.banner.publicId;
  if (req.file) blog.banner = await saveImage(req.file.buffer);

  await blog.save();
  if (req.file) await deleteImages([oldImage]);
  // Comments show the blog title and banner
  await clearCache('blogs:', 'comments:');

  logger.info('Blog updated', { blogId: blog.id });
  res.json({ blog });
};

/** Delete blogs together with their comments, likes and banner images. */
export const removeBlogs = async (
  filter: { _id: string } | { author: string },
) => {
  const blogs = await Blog.find(filter).select('banner.publicId').lean();
  const ids = blogs.map(({ _id }) => _id);
  const comments = await Comment.find({ blog: { $in: ids } })
    .select('_id')
    .lean();

  await Like.deleteMany({
    $or: [
      { blogId: { $in: ids } },
      { commentId: { $in: comments.map(({ _id }) => _id) } },
    ],
  });
  await Comment.deleteMany({ blog: { $in: ids } });
  await Blog.deleteMany({ _id: { $in: ids } });
  await deleteImages(blogs.map(({ banner }) => banner.publicId));
  await clearCache('blogs:', 'comments:');

  return blogs.length;
};

export const deleteBlog = async (req: Request, res: Response) => {
  const { blogId } = req.params;
  if (!(await removeBlogs({ _id: blogId }))) throw notFound('Blog not found');

  logger.info('Blog deleted', { blogId });
  res.sendStatus(204);
};
