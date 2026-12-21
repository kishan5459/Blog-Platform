import fs from 'node:fs/promises';
import path from 'node:path';

import { assertConfig } from '@/config';
import { clearCache } from '@/lib/cache';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import redis from '@/lib/redis';
import { saveImage } from '@/lib/storage';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import User from '@/models/user';

interface Post {
  title: string;
  content: string;
  banner: string;
  daysAgo: number;
}

const DAY = 24 * 60 * 60 * 1000;
const SEED_DIR = path.resolve('seed');

/** Fill an empty database with demo content. Needs SEED_ADMIN_EMAIL and SEED_PASSWORD. */
const seed = async () => {
  assertConfig();
  const { SEED_ADMIN_EMAIL: email, SEED_PASSWORD: password } = process.env;
  if (!email || !password || password.length < 8) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_PASSWORD (8+ characters)');
  }

  await connectToDatabase();
  await redis.connect().catch(() => {});

  if (await Blog.exists({})) {
    console.log('The database already has posts, nothing to do');
    return;
  }

  const admin =
    (await User.findOne({ email })) ??
    (await User.create({
      username: 'bitblog',
      firstName: 'Demo',
      lastName: 'Author',
      email,
      password,
      role: 'admin',
    }));
  const reader = await User.create({
    username: 'demo-reader',
    email: 'reader@example.com',
    password,
  });

  const posts: Post[] = JSON.parse(
    await fs.readFile(path.join(SEED_DIR, 'posts.json'), 'utf8'),
  );
  for (const [index, post] of posts.entries()) {
    const image = await fs.readFile(
      path.join(SEED_DIR, 'banners', `${post.banner}.webp`),
    );
    const date = new Date(Date.now() - post.daysAgo * DAY);
    const commented = index < 3;
    const blog = await Blog.create({
      title: post.title,
      content: post.content,
      banner: await saveImage(image),
      author: admin._id,
      status: 'published',
      commentsCount: commented ? 1 : 0,
      publishedAt: date,
      updatedAt: date,
    });
    if (commented) {
      await Comment.create({
        blog: blog._id,
        user: reader._id,
        content: 'Clear and to the point, thanks for writing this!',
      });
    }
  }
  await clearCache('blogs:', 'comments:');
  console.log(`Created ${posts.length} posts and 2 users`);
};

seed()
  .catch((err) => {
    console.error(String(err));
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
    redis.disconnect();
  });
