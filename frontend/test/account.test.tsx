import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { admin, makeUser, mockApi, page, renderApp, session } from './helpers';

const lists = {
  'GET /blogs': page('blogs', []),
  'GET /comments': page('comments', []),
  'GET /users': page('users', [admin]),
};

const fill = async (user: ReturnType<typeof renderApp>) => {
  await user.type(screen.getByLabelText('Email'), 'me@example.com');
  await user.type(screen.getByLabelText('Password'), 'long-password');
};

describe('login', () => {
  it('takes an admin to the dashboard', async () => {
    const { called } = mockApi({
      ...session(admin),
      ...lists,
      'POST /auth/login': { body: { accessToken: 't1' } },
    });
    const user = renderApp('/login');
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Login' }));

    // Also fails if a component breaks while the route changes
    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument();
    expect(called('GET /users/current')[0].auth).toBe('Bearer t1');
  });

  it('returns a reader to the page that needed a login', async () => {
    mockApi({
      ...session(makeUser()),
      'POST /auth/login': { body: { accessToken: 't1' } },
    });
    const user = renderApp('/settings');
    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument();
  });

  it('shows a wrong password and a lost connection', async () => {
    mockApi({
      'POST /auth/login': {
        status: 401,
        body: { message: 'Email or password is invalid' },
      },
    });
    const user = renderApp('/login');
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('is invalid');

    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await user.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot reach the server',
      ),
    );
  });
});

describe('sign up', () => {
  it('sends the chosen role, shows field errors and reveals the password', async () => {
    const { called } = mockApi({
      'POST /auth/register': {
        status: 400,
        body: { errors: { email: { msg: 'This email is already in use' } } },
      },
    });
    const user = renderApp('/signup');
    await user.click(screen.getByLabelText('admin'));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(
      await screen.findByText('This email is already in use'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(called('POST /auth/register')[0].body).toMatchObject({
      role: 'admin',
    });
  });
});

describe('session', () => {
  it('is restored after a reload and ends on log out', async () => {
    const { called } = mockApi({
      ...session(makeUser()),
      ...lists,
      'POST /auth/logout': { status: 204 },
    });
    const user = renderApp('/', { loggedIn: true });
    await user.click(
      await screen.findByRole('button', { name: 'Account menu' }),
    );
    expect(screen.queryByRole('menuitem', { name: 'Dashboard' })).toBeNull(); // not an admin
    await user.click(await screen.findByRole('menuitem', { name: 'Log out' }));

    expect(
      await screen.findByRole('link', { name: 'Login' }),
    ).toBeInTheDocument();
    expect(called('POST /auth/logout')).toHaveLength(1);
    expect(localStorage.getItem('has-session')).toBeNull();
  });

  it('falls back to a guest when the session is gone', async () => {
    mockApi({ ...lists, 'POST /auth/refresh-token': { status: 401 } });
    renderApp('/', { loggedIn: true });
    expect(
      await screen.findByRole('link', { name: 'Login' }),
    ).toBeInTheDocument();
  });

  it('keeps readers out of the admin area', async () => {
    mockApi({ ...session(makeUser()), ...lists });
    renderApp('/admin', { loggedIn: true });
    expect(await screen.findByText(/Mastering the Craft/)).toBeInTheDocument();
  });
});

describe('settings', () => {
  it('saves the profile and changes the password', async () => {
    const { called } = mockApi({
      ...session(makeUser({ firstName: 'Asha' })),
      'PUT /users/current': { body: {} },
    });
    const user = renderApp('/settings', { loggedIn: true });
    const first = await screen.findByLabelText('First name');
    expect(first).toHaveValue('Asha');
    await user.clear(first);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(called('PUT /users/current')).toHaveLength(1));
    expect(called('PUT /users/current')[0].body).toMatchObject({
      first_name: '',
      username: 'reader',
    });

    const change = screen.getByRole('button', { name: 'Change password' });
    await user.click(change);
    expect(
      await screen.findByText('Fill in both passwords'),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Current password'), 'old-password');
    await user.type(screen.getByLabelText('New password'), 'new-password');
    await user.click(change);
    await waitFor(() => expect(called('PUT /users/current')).toHaveLength(2));
    expect(called('PUT /users/current')[1].body).toEqual({
      current_password: 'old-password',
      password: 'new-password',
    });
  });

  it('shows validation errors next to the field', async () => {
    mockApi({
      ...session(makeUser()),
      'PUT /users/current': {
        status: 400,
        body: { errors: { website: { msg: 'Enter a full URL' } } },
      },
    });
    const user = renderApp('/settings', { loggedIn: true });
    await user.click(
      await screen.findByRole('button', { name: 'Save changes' }),
    );
    await waitFor(() => expect(screen.getByLabelText('Website')).toBeInvalid());
  });

  it('deletes the account after a confirmation', async () => {
    const { called } = mockApi({
      ...session(makeUser()),
      ...lists,
      'DELETE /users/current': { status: 204 },
      'POST /auth/logout': { status: 204 },
    });
    const user = renderApp('/settings', { loggedIn: true });
    await user.click(
      await screen.findByRole('button', { name: 'Delete account' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/Mastering the Craft/)).toBeInTheDocument();
    expect(called('DELETE /users/current')).toHaveLength(1);
  });
});
