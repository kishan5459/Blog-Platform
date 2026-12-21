import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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

const routes = {
  ...session(admin),
  'GET /blogs': page(
    'blogs',
    [makeBlog(1), makeBlog(2, { status: 'draft' })],
    11,
  ),
  'GET /comments': page(
    'comments',
    [makeComment(), makeComment({ _id: 'c2', user: null })],
    4,
  ),
  'GET /users': page('users', [admin, makeUser()], 27),
};
const open = (path: string, extra = {}) => {
  const api = mockApi({ ...routes, ...extra });
  return { ...api, user: renderApp(path, { loggedIn: true }) };
};

const confirm = async (user: ReturnType<typeof renderApp>, name = 'Delete') => {
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name }));
};

describe('dashboard', () => {
  it('shows totals, recent items and deleted accounts', async () => {
    const { called, user } = open('/admin');
    for (const total of ['11', '4', '27']) {
      expect(await screen.findByText(total)).toBeInTheDocument();
    }
    expect(called('GET /blogs')[0].url).toContain('status=all');
    expect(screen.getByText('Account deleted')).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'Toggle sidebar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('blogs', () => {
  it('unpublishes from the menu', async () => {
    const { called, user } = open('/admin/blogs', {
      'PUT /blogs/post-1': { body: {} },
    });
    await user.click(
      await screen.findByRole('button', { name: 'Actions for Post 1' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Unpublish' }),
    );
    await waitFor(() =>
      expect(called('PUT /blogs/post-1')[0]?.body).toEqual({ status: 'draft' }),
    );
  });

  it('deletes only after a confirmation', async () => {
    const { called, user } = open('/admin/blogs', {
      'DELETE /blogs/b1': { status: 204 },
    });
    const ask = async () => {
      await user.click(
        await screen.findByRole('button', { name: 'Actions for Post 1' }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    };
    await ask();
    await confirm(user, 'Cancel');
    expect(called('DELETE /blogs/b1')).toHaveLength(0);
    await ask();
    await confirm(user);
    await waitFor(() => expect(called('DELETE /blogs/b1')).toHaveLength(1));
  });
});

describe('comments and users', () => {
  it('likes and removes a comment', async () => {
    const { called, user } = open('/admin/comments', {
      'POST /likes/comment/c1': { body: {} },
      'DELETE /comments/c1': {
        status: 500,
        body: { message: 'Internal server error' },
      },
    });
    await user.click(
      (await screen.findAllByRole('button', { name: 'Like comment' }))[0],
    );
    await waitFor(() =>
      expect(called('POST /likes/comment/c1')).toHaveLength(1),
    );
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    await confirm(user);
    expect(
      await screen.findByText('Internal server error'),
    ).toBeInTheDocument();
  });

  it('deletes another user, but offers no button for yourself', async () => {
    const { called, user } = open('/admin/users', {
      'DELETE /users/u1': { status: 204 },
    });
    const button = await screen.findByRole('button', {
      name: 'Delete reader@example.com',
    });
    expect(
      screen.queryByRole('button', { name: 'Delete admin@example.com' }),
    ).toBeNull();
    await user.click(button);
    expect(
      await screen.findByText(/Delete User Account: reader@example.com/),
    ).toBeInTheDocument();
    await confirm(user);
    await waitFor(() => expect(called('DELETE /users/u1')).toHaveLength(1));
  });
});

describe('editor', () => {
  const png = (size = 10, type = 'image/png') =>
    new File([new Uint8Array(size)], 'banner', { type });

  it('explains what is missing before publishing', async () => {
    const { user, calls } = open('/admin/blogs/new');
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await user.click(publish);
    expect(await screen.findByText('Add a banner image')).toBeInTheDocument();

    const input = screen.getByLabelText('Banner image');
    fireEvent.change(input, { target: { files: [png(10, 'image/gif')] } });
    expect(
      await screen.findByText('Choose a PNG, JPEG or WebP image'),
    ).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [png(2 * 1024 * 1024 + 1)] } });
    expect(await screen.findByText(/smaller than 2MB/)).toBeInTheDocument();

    fireEvent.change(input, { target: { files: [png()] } });
    expect(await screen.findByAltText('Banner preview')).toBeInTheDocument();
    await user.click(publish);
    expect(await screen.findByText('Add a title')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Title'), 'My post');
    await user.click(publish);
    expect(await screen.findByText('Write some content')).toBeInTheDocument();
    expect(calls.some(({ key }) => key === 'POST /blogs')).toBe(false);
  });

  it('formats and saves an existing post', async () => {
    const { called, user } = open('/admin/blogs/post-1/edit', {
      'GET /blogs/post-1': {
        body: { blog: makeBlog(1, { content: '<p>Hello</p>' }) },
      },
      'PUT /blogs/post-1': { body: {} },
    });
    const press = (name: string) =>
      user.click(screen.getByRole('button', { name }));

    expect(await screen.findByLabelText('Title')).toHaveValue('Post 1');
    await press('Heading');
    await user.click(
      await screen.findByRole('menuitem', { name: 'Heading 2' }),
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Hello' }),
    ).toBeInTheDocument();
    await press('Undo');
    await press('Redo');
    await press('Heading');
    await user.click(
      await screen.findByRole('menuitem', { name: 'Paragraph' }),
    );
    await press('Ordered list');
    await press('Bullet list');
    for (const name of ['Bold', 'Italic', 'Strikethrough', 'Inline code'])
      await press(name);

    await press('Save changes');
    expect(
      await screen.findByRole('heading', { name: 'All Blogs' }),
    ).toBeInTheDocument();
    const body = called('PUT /blogs/post-1')[0].body as Record<string, string>;
    expect(body).toMatchObject({ title: 'Post 1', status: 'published' });
    expect(body.content).toContain('<ul><li><p>Hello</p></li></ul>');
    expect(body.banner_image).toBeUndefined();
  });

  it('saves a new draft', async () => {
    const { called, user } = open('/admin/blogs/new', {
      'POST /blogs': { status: 201 },
    });
    fireEvent.change(await screen.findByLabelText('Banner image'), {
      target: { files: [png()] },
    });
    await user.type(screen.getByLabelText('Title'), 'Idea');
    const content = screen.getByRole('textbox', { name: 'Content' });
    content.innerHTML = '<p>Some words</p>'; // jsdom cannot type into contenteditable
    await waitFor(() => expect(content).toHaveTextContent('Some words'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await user.click(screen.getByRole('button', { name: 'Save as draft' }));
    await waitFor(() => expect(called('POST /blogs')).toHaveLength(1));
    expect(called('POST /blogs')[0].body).toMatchObject({
      title: 'Idea',
      status: 'draft',
    });
  });
});
