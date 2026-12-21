import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  api,
  ApiError,
  refreshSession,
  setAccessToken,
  setSessionEndHandler,
} from '@/lib/api';
import { excerpt, nameOf, readingTime, timeAgo } from '@/lib/utils';
import { mockApi } from './helpers';

describe('text helpers', () => {
  it('turns HTML into plain text without running it', () => {
    expect(excerpt('<h2>One</h2><p>Two &amp; three</p>')).toBe(
      'One Two & three',
    );
    expect(excerpt('<p>abcdef</p>', 3)).toBe('abc');
  });

  it('formats relative dates', () => {
    const now = Date.parse('2026-06-15T12:00:00Z');
    expect(timeAgo('2026-06-15T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-06-15T11:58:00Z', now)).toBe('2 minutes ago');
    expect(timeAgo('2026-06-14T12:00:00Z', now)).toBe('1 day ago');
    expect(timeAgo('2026-02-10T12:00:00Z', now)).toBe('4 months ago');
    expect(timeAgo('2024-01-01T12:00:00Z', now)).toBe('2 years ago');
  });

  it('prefers the full name and rounds reading time up to a minute', () => {
    expect(nameOf({ _id: '1', username: 'x', firstName: 'Ada' })).toBe('Ada');
    expect(nameOf({ _id: '1', username: 'x' })).toBe('x');
    expect(readingTime('<p>short</p>')).toBe(1);
    expect(readingTime(`<p>${'word '.repeat(600)}</p>`)).toBe(3);
  });
});

describe('api client', () => {
  beforeEach(() => setAccessToken(null));

  it('refreshes an expired token once and repeats the requests', async () => {
    setAccessToken('old');
    let valid = false;
    const { called } = mockApi({
      'GET /likes': () => (valid ? { body: { ok: true } } : { status: 401 }),
      'POST /auth/refresh-token': () => {
        valid = true;
        return { body: { accessToken: 'new' } };
      },
    });
    const results = await Promise.all([api.get('/likes'), api.get('/likes')]);
    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(called('POST /auth/refresh-token')).toHaveLength(1);
    expect(called('GET /likes').at(-1)?.auth).toBe('Bearer new');
  });

  it('ends the session when the refresh fails', async () => {
    setAccessToken('old');
    const onEnd = vi.fn();
    setSessionEndHandler(onEnd);
    mockApi({
      'GET /likes': { status: 401, body: { message: 'expired' } },
      'POST /auth/refresh-token': { status: 401 },
    });
    await expect(api.get('/likes')).rejects.toThrow('expired');
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('exposes validation messages and survives non-JSON errors', async () => {
    mockApi({
      'POST /x': {
        status: 400,
        body: { errors: { email: { msg: 'Bad email' } } },
      },
      'DELETE /x': { status: 204 },
    });
    const error = await api
      .post<ApiError>('/x', {})
      .catch((err: ApiError) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.fields).toEqual({ email: 'Bad email' });
    expect(error.message).toBe('Bad email');
    expect(await api.delete('/x')).toBeUndefined();

    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 502 }));
    await expect(api.get('/x')).rejects.toThrow('Something went wrong');
  });

  it('treats a network failure during refresh as no session', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await refreshSession()).toBe(false);
  });
});
