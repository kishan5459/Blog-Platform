import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  startTransition,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import {
  api,
  refreshSession,
  setAccessToken,
  setSessionEndHandler,
} from '@/lib/api';

import type { Role, User } from '@/lib/types';

interface Credentials {
  email: string;
  password: string;
  role?: Role;
}

interface Auth {
  user: User | null;
  loading: boolean;
  signIn: (kind: 'login' | 'register', data: Credentials) => Promise<User>;
  signOut: () => Promise<void>;
  reload: () => Promise<User>;
}

const AuthContext = createContext<Auth | null>(null);

// Only remembers that a session may exist, so guests skip the refresh request
const HINT = 'has-session';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(
    () => localStorage.getItem(HINT) !== null,
  );

  const reload = useCallback(async () => {
    const { user } = await api.get<{ user: User }>('/users/current');
    setUser(user);
    return user;
  }, []);

  const endSession = useCallback(() => {
    localStorage.removeItem(HINT);
    setAccessToken(null);
    // Same priority as a route change, so a page left on sign-out does not redirect to login
    startTransition(() => setUser(null));
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setSessionEndHandler(endSession);
    if (localStorage.getItem(HINT) === null) return;

    void refreshSession()
      .then(async (ok) => {
        if (ok) await reload();
        else endSession();
      })
      .catch(endSession)
      .finally(() => setLoading(false));
  }, [endSession, reload]);

  const signIn = useCallback<Auth['signIn']>(
    async (kind, data) => {
      const { accessToken } = await api.post<{ accessToken: string }>(
        `/auth/${kind}`,
        data,
      );
      setAccessToken(accessToken);
      localStorage.setItem(HINT, '1');
      queryClient.clear();
      return reload();
    },
    [queryClient, reload],
  );

  const signOut = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    endSession();
  }, [endSession]);

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, reload }),
    [user, loading, signIn, signOut, reload],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
};

export const useAuth = () => {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
};

/** Route guard. The API checks the role again; this only decides what to show. */
export const RequireAuth = ({ role }: { role?: Role }) => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  if (loading) return null;
  if (!user)
    return (
      <Navigate
        to='/login'
        state={{ from: pathname }}
        replace
      />
    );
  if (role && user.role !== role)
    return (
      <Navigate
        to='/'
        replace
      />
    );
  return <Outlet />;
};
