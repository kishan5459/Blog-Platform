import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import redis from '@/lib/redis';
import { UPLOAD_DIR } from '@/lib/storage';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';
import {
  api,
  createBlog,
  PNG,
  signUp,
  signUpAdmin,
  useDatabase,
  V1,
} from './helpers';

useDatabase();

const fileOf = (url: string) => path.join(UPLOAD_DIR, path.basename(url));
const exists = (file: string) =>
  fs.access(file).then(
    () => true,
    () => false,
  );

describe('create', () => {
  it('stores the post, removes scripts and serves the banner', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth, {
      title: 'C++ & Node.js: 10 Tips!',
      content: '<p onclick="x()">Hi</p><script>alert(1)</script>',
    });

    expect(blog.slug).toMatch(/^c-node-js-10-tips-[0-9a-f]{6}$/);
    expect(blog.content).toBe('<p>Hi</p>');
    expect(blog.banner).toMatchObject({ width: 1, height: 1 });

    const image = await api().get(blog.banner.url);
    expect(image.status).toBe(200);
    expect(image.headers['cache-control']).toContain('immutable');
  });

  it('is only for admins', async () => {
    const { auth } = await signUp();
    expect((await api().post(`${V1}/blogs`)).status).toBe(401);
    expect((await api().post(`${V1}/blogs`).set(auth)).status).toBe(403);
  });

  it('validates the fields and the banner', async () => {
    const { auth } = await signUpAdmin();
    const post = (content: string) =>
      api()
        .post(`${V1}/blogs`)
        .set(auth)
        .field('title', 'T')
        .field('content', content);

    const empty = await post('<p></p>').attach('banner_image', PNG, 'a.png');
    expect(empty.body.errors.content.msg).toBe('Content is required');
    expect((await post('<p>x</p>')).body.message).toBe(
      'Blog banner is required',
    );

    const fake = await post('<p>x</p>').attach(
      'banner_image',
      Buffer.from('<svg/>'),
      'a.png',
    );
    expect(fake.status).toBe(400);
    expect(fake.body.message).toMatch(/PNG, JPEG or WebP/);

    const big = await post('<p>x</p>').attach(
      'banner_image',
      Buffer.alloc(2 * 1024 * 1024 + 1),
      'a.png',
    );
    expect(big.status).toBe(413);
    const wrongField = await post('<p>x</p>').attach('other', PNG, 'a.png');
    expect(wrongField.status).toBe(400);
  });
});

describe('read', () => {
  it('hides drafts from everyone except admins', async () => {
    const admin = await signUpAdmin();
    const user = await signUp();
    const draft = await createBlog(admin.auth, {
      title: 'Secret',
      status: 'draft',
    });
    await createBlog(admin.auth, { title: 'Public' });

    const titles = async (query: string, auth = {}) =>
      (await api().get(`${V1}/blogs${query}`).set(auth)).body.blogs.map(
        (blog: { title: string }) => blog.title,
      );

    expect(await titles('')).toEqual(['Public']);
    expect(await titles('?status=all')).toEqual(['Public']);
    expect(await titles('?status=all', user.auth)).toEqual(['Public']);
    expect(await titles('?status=all', admin.auth)).toEqual([
      'Public',
      'Secret',
    ]);
    expect(await titles('?status=draft', admin.auth)).toEqual(['Secret']);

    const read = (auth = {}) =>
      api().get(`${V1}/blogs/${draft.slug}`).set(auth);
    // The admin reads first, so this also covers the cached copy
    expect((await read(admin.auth)).status).toBe(200);
    expect((await read()).status).toBe(404);
    expect((await read(user.auth)).status).toBe(404);
  });

  it('pages through the list and does not expose author emails', async () => {
    const { auth } = await signUpAdmin();
    for (const title of ['One', 'Two', 'Three'])
      await createBlog(auth, { title });

    const res = await api().get(`${V1}/blogs?limit=1&offset=1`);
    expect(res.body).toMatchObject({ total: 3, limit: 1, offset: 1 });
    expect(res.body.blogs[0].title).toBe('Two');
    expect(res.body.blogs[0].author.email).toBeUndefined();
    expect((await api().get(`${V1}/blogs?limit=500`)).status).toBe(400);
  });

  it('lists posts by author', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth);
    const mine = await api().get(`${V1}/blogs/user/${blog.author}`);
    expect(mine.body.total).toBe(1);
    const other = await api().get(`${V1}/blogs/user/${blog._id}`);
    expect(other.body.total).toBe(0);
    expect((await api().get(`${V1}/blogs/user/nope`)).status).toBe(400);
  });

  it('caches the list and counts views without changing the edit date', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth);
    await api().get(`${V1}/blogs`);
    expect(await redis.keys('blogs:list:*')).toHaveLength(1);
    expect((await api().get(`${V1}/blogs`)).body.total).toBe(1);

    await api().post(`${V1}/blogs/${blog.slug}/view`);
    await api().post(`${V1}/blogs/${blog.slug}/view`);
    const saved = await Blog.findById(blog._id).lean<{
      viewsCount: number;
      updatedAt: Date;
    }>();
    expect(saved?.viewsCount).toBe(2);
    expect(saved?.updatedAt.toISOString()).toBe(blog.updatedAt);
    expect((await api().get(`${V1}/blogs/missing`)).status).toBe(404);
  });
});

describe('update', () => {
  it('changes fields, replaces the banner and refreshes the cache', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth);
    await api().get(`${V1}/blogs/${blog.slug}`);

    const res = await api()
      .put(`${V1}/blogs/${blog.slug}`)
      .set(auth)
      .field('title', 'New title')
      .field('content', '<p>New</p><img src=x onerror=alert(1)>')
      .attach('banner_image', PNG, 'new.png');
    expect(res.status).toBe(200);
    expect(res.body.blog.content).not.toContain('onerror');
    expect(await exists(fileOf(blog.banner.url))).toBe(false);
    expect(await exists(fileOf(res.body.blog.banner.url))).toBe(true);

    const fresh = await api().get(`${V1}/blogs/${blog.slug}`);
    expect(fresh.body.blog.title).toBe('New title');
  });

  it('can unpublish a post with a JSON body', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth);
    await api()
      .put(`${V1}/blogs/${blog.slug}`)
      .set(auth)
      .send({ status: 'draft' });
    expect((await api().get(`${V1}/blogs/${blog.slug}`)).status).toBe(404);

    const missing = await api()
      .put(`${V1}/blogs/none`)
      .set(auth)
      .send({ title: 'x' });
    expect(missing.status).toBe(404);
  });
});

describe('delete', () => {
  it('removes the post with its banner, comments and likes', async () => {
    const { auth } = await signUpAdmin();
    const blog = await createBlog(auth);
    await api().post(`${V1}/likes/blog/${blog._id}`).set(auth);
    const comment = await api()
      .post(`${V1}/comments/blog/${blog._id}`)
      .set(auth)
      .send({ content: 'Nice' });
    await api()
      .post(`${V1}/likes/comment/${comment.body.comment._id}`)
      .set(auth);

    const remove = () => api().delete(`${V1}/blogs/${blog._id}`).set(auth);
    expect((await remove()).status).toBe(204);
    expect(await exists(fileOf(blog.banner.url))).toBe(false);
    expect(await Comment.countDocuments()).toBe(0);
    expect(await Like.countDocuments()).toBe(0);
    expect((await remove()).status).toBe(404);
  });
});
