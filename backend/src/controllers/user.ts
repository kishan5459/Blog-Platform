import bcrypt from 'bcrypt';

import { removeBlogs } from '@/controllers/blog';
import { clearCache } from '@/lib/cache';
import { badRequest, notFound } from '@/lib/errors';
import { logger } from '@/lib/winston';
import Token from '@/models/token';
import User from '@/models/user';
import { pagination } from '@/utils/pagination';

import type { Request, Response } from 'express';

export const SOCIAL_LINKS = [
  'website',
  'facebook',
  'instagram',
  'linkedin',
  'x',
  'youtube',
] as const;

export const getCurrentUser = async (req: Request, res: Response) => {
  res.json({ user: await User.findById(req.userId).select('-__v').lean() });
};

export const updateCurrentUser = async (req: Request, res: Response) => {
  const user = await User.findById(req.userId).select('+password');
  if (!user) throw notFound('User not found');

  const { username, email, password, current_password } = req.body;

  if (password) {
    const matches = await bcrypt.compare(current_password ?? '', user.password);
    if (!matches) throw badRequest('Current password is incorrect');
    user.password = password;
  }
  if (username) user.username = username;
  if (email) user.email = email;

  // An empty string clears an optional field
  const optional = (value: unknown) => (value ? String(value) : undefined);
  if ('first_name' in req.body) user.firstName = optional(req.body.first_name);
  if ('last_name' in req.body) user.lastName = optional(req.body.last_name);
  for (const link of SOCIAL_LINKS) {
    if (link in req.body)
      user.set(`socialLinks.${link}`, optional(req.body[link]));
  }

  await user.save();

  // A new password signs out every other device
  if (password) {
    await Token.deleteMany({
      userId: user._id,
      token: { $ne: String(req.cookies.refreshToken ?? '') },
    });
  }
  await clearCache('blogs:', 'comments:'); // both show the author's name

  res.json({ user: await User.findById(user._id).select('-__v').lean() });
};

const removeUser = async (userId: string) => {
  const { deletedCount } = await User.deleteOne({ _id: userId });
  if (!deletedCount) throw notFound('User not found');

  await Token.deleteMany({ userId });
  // Comments stay and are shown as "Account deleted"
  await removeBlogs({ author: userId });
  logger.info('User deleted', { userId });
};

export const deleteCurrentUser = async (req: Request, res: Response) => {
  await removeUser(String(req.userId));
  res.clearCookie('refreshToken').sendStatus(204);
};

export const deleteUser = async (req: Request, res: Response) => {
  if (req.params.userId === req.userId) {
    throw badRequest('Use account settings to delete your own account');
  }
  await removeUser(req.params.userId);
  res.sendStatus(204);
};

export const getAllUsers = async (req: Request, res: Response) => {
  const { limit, offset } = pagination(req);
  const [total, users] = await Promise.all([
    User.countDocuments(),
    User.find()
      .select('-__v')
      .sort({ createdAt: -1, _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
  ]);
  res.json({ limit, offset, total, users });
};

export const getUser = async (req: Request, res: Response) => {
  const user = await User.findById(req.params.userId).select('-__v').lean();
  if (!user) throw notFound('User not found');
  res.json({ user });
};
