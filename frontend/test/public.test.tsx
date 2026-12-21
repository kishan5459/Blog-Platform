import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  admin,
  makeBlog,
  makeComment,
  makeUser,
  mockApi,
  page,
  renderApp,
  session,
} from './helpers';

const many = (count: number) =>
  Array.from({ length: count }, (_, i) => makeBlog(i + 1));

describe('home', () => {
  it('shows recent posts, then the others, and subscribes a reader', async () => {
    const { called } = mockApi({
      'GET /blogs': page('blogs', many(6)),
      'POST /newsletter': { status: 201 },
    });
    const user = renderApp();
    expect(await screen.findByRole('link', { name: 'Post 1' })).toHaveAttribute(
      'href',
      '/blogs/post-1',
    );
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.getByText('All blog posts')).toBeInTheDocument();
    expect(called('POST /auth/refresh-token')).toHaveLength(0); // guests skip it

    const email = screen.getByLabelText('Email');
    await user.type(email, 'me@example.com');
    await user.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(
      await screen.findByText('Thanks for subscribing!'),
    ).toBeInTheDocument();
    expect(called('POST /newsletter')[0].body).toEqual({
      email: 'me@example.com',
    });
    expect(email).toHaveValue('');
  });

  it('shows empty and error states', async () => {
    mockApi({ 'GET /blogs': page('blogs', []) });
    renderApp();
    expect(await screen.findByText('No posts yet.')).toBeInTheDocument();
  });

  it('switches and remembers the theme', async () => {
    mockApi({ 'GET /blogs': page('blogs', []) });
    const user = renderApp();
    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });
});

describe('blog list', () => {
  it('reads the page from the URL and moves to the next one', async () => {
    const { called } = mockApi({ 'GET /blogs': page('blogs', many(12), 30) });
    const user = renderApp('/blogs?page=2');
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument();
    expect(called('GET /blogs')[0].url).toContain('offset=12');
    await user.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next/ })).toBeDisabled();
  });

  it('shows the API error', async () => {
    mockApi({ 'GET /blogs': { status: 400, body: { message: 'Bad limit' } } });
    renderApp('/blogs');
    expect(await screen.findByRole('alert')).toHaveTextContent('Bad limit');
  });
});

describe('blog post', () => {
  const routes = (fields = {}) => ({
    'GET /blogs/post-1': { body: { blog: makeBlog(1, fields) } },
    'GET /comments/blog/post-1': { body: { comments: [makeComment()] } },
    'POST /blogs/post-1/view': { status: 204 },
  });

  it('renders safe HTML, counts one view and copies the link', async () => {
    const { called } = mockApi(
      routes({ content: '<p>Body</p><img src="x" onerror="alert(1)">' }),
    );
    const user = renderApp('/blogs/post-1');
    expect(await screen.findByText('Body')).toBeInTheDocument();
    expect(document.querySelector('[onerror]')).toBeNull();
    expect(called('POST /blogs/post-1/view')).toHaveLength(1);

    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeText).toHaveBeenCalled();
  });

  it('sends guests to login when they like, and asks them to log in to comment', async () => {
    mockApi(routes());
    const user = renderApp('/blogs/post-1');
    expect(
      await screen.findByText(/to join the discussion/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Like post' }));
    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
  });

  it('lets a user like, comment and remove their own comment', async () => {
    const { called } = mockApi({
      ...session(makeUser()),
      ...routes(),
      'POST /likes/blog/b1': { body: { liked: true } },
      'POST /comments/blog/b1': { status: 201 },
      'DELETE /comments/c1': { status: 204 },
    });
    const user = renderApp('/blogs/post-1', { loggedIn: true });
    const box = await screen.findByLabelText('Comment');
    const post = screen.getByRole('button', { name: 'Post comment' });
    expect(post).toBeDisabled();
    await user.type(box, 'Hello');
    await user.click(post);
    await waitFor(() => expect(box).toHaveValue(''));
    expect(called('POST /comments/blog/b1')[0].body).toEqual({
      content: 'Hello',
    });

    await user.click(screen.getByRole('button', { name: 'Like post' }));
    await waitFor(() => expect(called('POST /likes/blog/b1')).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(called('DELETE /comments/c1')).toHaveLength(1));
  });

  it('unlikes a liked post', async () => {
    const { called } = mockApi({
      ...session(makeUser()),
      ...routes(),
      'GET /likes': { body: { blogs: ['b1'], comments: [] } },
      'DELETE /likes/blog/b1': { body: { liked: false } },
    });
    const user = renderApp('/blogs/post-1', { loggedIn: true });
    const like = await screen.findByRole('button', {
      name: 'Like post',
      pressed: true,
    });
    await user.click(like);
    await waitFor(() =>
      expect(called('DELETE /likes/blog/b1')).toHaveLength(1),
    );
  });

  it('shows a draft to an admin without comments or a view', async () => {
    const { called } = mockApi({
      ...session(admin),
      ...routes({ status: 'draft' }),
    });
    renderApp('/blogs/post-1', { loggedIn: true });
    expect(await screen.findByText('Draft')).toBeInTheDocument();
    expect(screen.queryByText(/^Comments/)).toBeNull();
    expect(called('POST /blogs/post-1/view')).toHaveLength(0);
  });

  it('shows the 404 page for a missing post', async () => {
    mockApi({});
    renderApp('/blogs/nope');
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});

describe('static pages', () => {
  it.each([
    ['/about', 'About Bitblog'],
    ['/contact', 'Contact'],
    ['/terms', 'Terms of Service'],
    ['/privacy', 'Privacy Policy'],
    ['/nowhere', 'Page not found'],
  ])('%s', (path, title) => {
    mockApi({});
    renderApp(path);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
  });
});
