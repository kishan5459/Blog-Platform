import { describe, expect, it } from 'vitest';

import Blog from '@/models/blog';
import Subscriber from '@/models/subscriber';
import {
  api,
  createBlog,
  signUp,
  signUpAdmin,
  useDatabase,
  V1,
} from './helpers';

useDatabase();

const setup = async () => {
  const admin = await signUpAdmin();
  const user = await signUp();
  const blog = await createBlog(admin.auth);
  const comment = (auth: Record<string, string>, content = 'Great post') =>
    api().post(`${V1}/comments/blog/${blog._id}`).set(auth).send({ content });
  return { admin, user, blog, comment };
};

describe('comments', () => {
  it('adds a comment, shows it at once and updates the count', async () => {
    const { user, blog, comment } = await setup();
    const list = () => api().get(`${V1}/comments/blog/${blog.slug}`);
    expect((await list()).body.comments).toEqual([]); // cached as empty

    const res = await comment(user.auth);
    expect(res.status).toBe(201);
    expect(res.body.comment.user.username).toBe(user.user.username);

    expect((await list()).body.comments).toHaveLength(1);
    const read = await api().get(`${V1}/blogs/${blog.slug}`);
    expect(read.body.blog.commentsCount).toBe(1);
  });

  it('rejects empty comments and comments on drafts', async () => {
    const { admin, user, blog, comment } = await setup();
    expect((await comment(user.auth, '   ')).status).toBe(400);
    await api()
      .put(`${V1}/blogs/${blog.slug}`)
      .set(admin.auth)
      .send({ status: 'draft' });
    expect((await comment(user.auth)).status).toBe(404);
    expect((await api().get(`${V1}/comments/blog/${blog.slug}`)).status).toBe(
      404,
    );
  });

  it('lets the owner and an admin delete a comment, but nobody else', async () => {
    const { admin, user, blog, comment } = await setup();
    const other = await signUp('other@example.com');
    const add = async () => (await comment(user.auth)).body.comment._id;
    const remove = (id: string, auth: Record<string, string>) =>
      api().delete(`${V1}/comments/${id}`).set(auth);

    const first = await add();
    expect((await remove(first, other.auth)).status).toBe(403);
    expect((await remove(first, user.auth)).status).toBe(204);
    expect((await remove(first, user.auth)).status).toBe(404);
    expect((await remove(await add(), admin.auth)).status).toBe(204);
    expect((await Blog.findById(blog._id))?.commentsCount).toBe(0);
  });

  it('lists all comments for admins only', async () => {
    const { admin, user, comment } = await setup();
    await comment(user.auth);
    const list = (auth: Record<string, string>) =>
      api().get(`${V1}/comments`).set(auth);
    expect((await list(user.auth)).status).toBe(403);
    const res = await list(admin.auth);
    expect(res.body.total).toBe(1);
    expect(res.body.comments[0].blog.title).toBe('Hello World');
  });
});

describe('likes', () => {
  it.each(['blog', 'comment'] as const)(
    'counts one like per user on a %s',
    async (target) => {
      const { user, blog, comment } = await setup();
      const id =
        target === 'blog'
          ? blog._id
          : (await comment(user.auth)).body.comment._id;
      const url = `${V1}/likes/${target}/${id}`;

      await Promise.all([
        api().post(url).set(user.auth),
        api().post(url).set(user.auth),
      ]);
      const again = await api().post(url).set(user.auth);
      expect(again.body).toEqual({ liked: true, likesCount: 1 });

      const mine = await api().get(`${V1}/likes`).set(user.auth);
      expect(mine.body[`${target}s`]).toEqual([id]);

      expect((await api().delete(url).set(user.auth)).body).toEqual({
        liked: false,
        likesCount: 0,
      });
      expect((await api().delete(url).set(user.auth)).body.likesCount).toBe(0);
    },
  );

  it('needs a login and an existing target', async () => {
    const { user, admin } = await setup();
    const url = `${V1}/likes/blog/64b000000000000000000000`;
    expect((await api().post(url)).status).toBe(401);
    expect((await api().post(url).set(user.auth)).status).toBe(404);
    expect(
      (
        await api()
          .post(`${V1}/likes/comment/64b000000000000000000000`)
          .set(admin.auth)
      ).status,
    ).toBe(404);
    expect(
      (await api().post(`${V1}/likes/blog/bad`).set(user.auth)).status,
    ).toBe(400);
  });
});

describe('newsletter', () => {
  it('stores an address once', async () => {
    const send = (email: string) =>
      api().post(`${V1}/newsletter`).send({ email });
    expect((await send('a@example.com')).status).toBe(201);
    expect((await send('A@example.com')).status).toBe(201);
    expect(await Subscriber.countDocuments()).toBe(1);
    expect((await send('nope')).status).toBe(400);
  });
});
