import { describe, expect, it } from 'vitest';

import Blog from '@/models/blog';
import Token from '@/models/token';
import User from '@/models/user';
import {
  api,
  createBlog,
  PASSWORD,
  signUp,
  signUpAdmin,
  useDatabase,
  V1,
} from './helpers';

useDatabase();

const update = (auth: Record<string, string>, body: object, cookie = '') =>
  api().put(`${V1}/users/current`).set(auth).set('Cookie', cookie).send(body);

describe('own profile', () => {
  it('updates and clears optional fields', async () => {
    const { auth, user } = await signUp();
    const res = await update(auth, {
      username: user.username, // keeping your own name is allowed
      email: user.email,
      first_name: 'Asha',
      last_name: 'Patel',
      website: 'https://example.com',
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      firstName: 'Asha',
      socialLinks: { website: 'https://example.com' },
    });
    expect(res.body.user.password).toBeUndefined();

    const cleared = await update(auth, { first_name: '', website: '' });
    expect(cleared.body.user.firstName).toBeUndefined();
    expect(cleared.body.user.lastName).toBe('Patel');
  });

  it('rejects taken names and unsafe links', async () => {
    const other = await signUp('other@example.com');
    const { auth } = await signUp();
    expect((await update(auth, { username: other.user.username })).status).toBe(
      400,
    );
    expect((await update(auth, { email: 'other@example.com' })).status).toBe(
      400,
    );
    expect(
      (await update(auth, { website: 'javascript:alert(1)' })).status,
    ).toBe(400);
  });

  it('needs the current password to change it, then signs out other devices', async () => {
    const { auth, cookie } = await signUp();
    await api()
      .post(`${V1}/auth/login`)
      .send({ email: 'user@example.com', password: PASSWORD });
    expect(await Token.countDocuments()).toBe(2);

    const password = 'a-new-password';
    expect((await update(auth, { password })).status).toBe(400);
    expect(
      (await update(auth, { password, current_password: PASSWORD }, cookie))
        .status,
    ).toBe(200);
    expect(await Token.countDocuments()).toBe(1);

    const login = await api()
      .post(`${V1}/auth/login`)
      .send({ email: 'user@example.com', password });
    expect(login.status).toBe(200);
  });

  it('can be deleted, together with its posts', async () => {
    const { auth } = await signUpAdmin();
    await createBlog(auth);
    expect((await api().delete(`${V1}/users/current`).set(auth)).status).toBe(
      204,
    );
    expect(await User.countDocuments()).toBe(0);
    expect(await Blog.countDocuments()).toBe(0);
    expect(await Token.countDocuments()).toBe(0);
  });
});

describe('admin', () => {
  it('lists, reads and deletes users', async () => {
    const admin = await signUpAdmin();
    const user = await signUp();
    expect((await api().get(`${V1}/users`).set(user.auth)).status).toBe(403);

    const { body } = await api().get(`${V1}/users`).set(admin.auth);
    expect(body.total).toBe(2);
    const [target, self] = body.users; // newest first
    const one = (id: string) => `${V1}/users/${id}`;

    expect(
      (await api().get(one(target._id)).set(admin.auth)).body.user.email,
    ).toBe('user@example.com');
    expect((await api().delete(one(self._id)).set(admin.auth)).status).toBe(
      400,
    );
    expect((await api().delete(one(target._id)).set(admin.auth)).status).toBe(
      204,
    );
    expect((await api().delete(one(target._id)).set(admin.auth)).status).toBe(
      404,
    );
    expect((await api().get(one(target._id)).set(admin.auth)).status).toBe(404);
  });

  it('keeps comments of a deleted user as "account deleted"', async () => {
    const admin = await signUpAdmin();
    const user = await signUp();
    const blog = await createBlog(admin.auth);
    await api()
      .post(`${V1}/comments/blog/${blog._id}`)
      .set(user.auth)
      .send({ content: 'Hi' });
    await api().delete(`${V1}/users/current`).set(user.auth);

    const { body } = await api().get(`${V1}/comments/blog/${blog.slug}`);
    expect(body.comments).toMatchObject([{ content: 'Hi', user: null }]);
  });
});
