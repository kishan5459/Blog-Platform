import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

import { App, createQueryClient } from '@/app';
import { setAccessToken } from '@/lib/api';

import type { Blog, Comment, User } from '@/lib/types';

export const makeUser = (fields: Partial<User> = {}): User => ({
  _id: 'u1',
  username: 'reader',
  email: 'reader@example.com',
  role: 'user',
  createdAt: '2026-01-01T00:00:00Z',
  ...fields,
});
export const admin = makeUser({
  _id: 'a1',
  username: 'boss',
  email: 'admin@example.com',
  role: 'admin',
});

export const makeBlog = (n: number, fields: Partial<Blog> = {}): Blog => ({
  _id: `b${n}`,
  title: `Post ${n}`,
  slug: `post-${n}`,
  content: `<h2>Intro</h2><p>Text ${n}</p>`,
  banner: { url: `/uploads/${n}.png`, width: 10, height: 5 },
  author: { _id: 'a1', username: 'boss', firstName: 'Big', lastName: 'Boss' },
  viewsCount: 7,
  likesCount: 2,
  commentsCount: 1,
  status: 'published',
  publishedAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...fields,
});

export const makeComment = (fields: Partial<Comment> = {}): Comment => ({
  _id: 'c1',
  content: 'Nice post',
  likesCount: 0,
  user: { _id: 'u1', username: 'reader' },
  blog: makeBlog(1),
  createdAt: '2026-01-01T00:00:00Z',
  ...fields,
});

type Reply = { status?: number; body?: unknown } | ((body: unknown) => Reply);

/** Fake API: keys are "METHOD /path", without the query string. Records every call. */
export const mockApi = (routes: Record<string, Reply>) => {
  const calls: { key: string; url: string; body: unknown; auth?: string }[] =
    [];

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = url.replace('/api/v1', '');
      const key = `${init.method ?? 'GET'} ${path.split('?')[0]}`;
      const body =
        init.body instanceof FormData
          ? Object.fromEntries(init.body)
          : init.body && JSON.parse(String(init.body));
      const auth = (init.headers as Record<string, string>)?.Authorization;
      calls.push({ key, url: path, body, auth });

      let reply = routes[key];
      if (typeof reply === 'function') reply = reply(body);
      const { status = 200, body: data = {} } = (reply ?? {
        status: 404,
        body: { message: `No mock for ${key}` },
      }) as { status?: number; body?: unknown };
      return new Response(status === 204 ? null : JSON.stringify(data), {
        status,
      });
    }),
  );
  return {
    calls,
    called: (key: string) => calls.filter((call) => call.key === key),
  };
};

export const page = (name: string, items: unknown[], total = items.length) => ({
  body: { limit: 20, offset: 0, total, [name]: items },
});

/** Routes used when a user is already logged in. */
export const session = (user: User): Record<string, Reply> => ({
  'POST /auth/refresh-token': { body: { accessToken: 'token' } },
  'GET /users/current': { body: { user } },
  'GET /likes': { body: { blogs: [], comments: [] } },
});

export const renderApp = (path = '/', { loggedIn = false } = {}) => {
  setAccessToken(null);
  if (loggedIn) localStorage.setItem('has-session', '1');
  render(
    <MemoryRouter initialEntries={[path]}>
      <App queryClient={createQueryClient()} />
    </MemoryRouter>,
  );
  return userEvent.setup();
};
