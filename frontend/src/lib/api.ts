const BASE = '/api/v1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Validation message for each field */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

// Kept in memory only: a script injected into the page cannot read it from storage
let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

let onSessionEnd = () => {};
export const setSessionEndHandler = (handler: () => void) => {
  onSessionEnd = handler;
};

let refreshing: Promise<boolean> | null = null;

/** Get a new access token from the HttpOnly cookie. Parallel callers share one request. */
export const refreshSession = () =>
  (refreshing ??= fetch(`${BASE}/auth/refresh-token`, { method: 'POST' })
    .then(async (res) => {
      accessToken = res.ok ? (await res.json()).accessToken : null;
      return res.ok;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    }));

const send = (method: string, path: string, body?: unknown) => {
  const isForm = body instanceof FormData;
  return fetch(BASE + path, {
    method,
    headers: {
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      ...(body !== undefined &&
        !isForm && { 'Content-Type': 'application/json' }),
    },
    body: isForm ? body : JSON.stringify(body),
  });
};

const request = async <T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> => {
  let res = await send(method, path, body);

  if (res.status === 401 && accessToken) {
    if (await refreshSession()) res = await send(method, path, body);
    else onSessionEnd();
  }
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (res.ok) return data as T;

  const fields = Object.fromEntries(
    Object.entries<{ msg: string }>(data?.errors ?? {}).map(([name, error]) => [
      name,
      error.msg,
    ]),
  );
  throw new ApiError(
    res.status,
    data?.message ??
      Object.values(fields)[0] ??
      'Something went wrong, please try again',
    fields,
  );
};

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
