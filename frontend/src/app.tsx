import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { Toaster } from 'sonner';

import { SiteLayout } from '@/components/site-layout';
import { ApiError } from '@/lib/api';
import { AuthProvider, RequireAuth } from '@/lib/auth';
import { useIsDark } from '@/lib/theme';
import { AdminLayout } from '@/pages/admin/layout';
import { Dashboard } from '@/pages/admin/dashboard';
import { AdminBlogs, AdminComments, AdminUsers } from '@/pages/admin/lists';
import { Login, Signup } from '@/pages/auth';
import { BlogDetail } from '@/pages/blog-detail';
import { Blogs } from '@/pages/blogs';
import { Home } from '@/pages/home';
import { Settings } from '@/pages/settings';
import { About, Contact, NotFound, Privacy, Terms } from '@/pages/static';

// The editor library is large and only admins need it
const BlogEditor = lazy(() =>
  import('@/pages/admin/blog-editor').then((page) => ({
    default: page.BlogEditor,
  })),
);

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx answers do not change by asking again
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status < 500),
      },
    },
  });

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: Chrome returns a promise here, which React would call as a cleanup
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

export const App = ({ queryClient }: { queryClient: QueryClient }) => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ScrollToTop />
      <Suspense>
        <Routes>
          <Route
            path='login'
            element={<Login />}
          />
          <Route
            path='signup'
            element={<Signup />}
          />

          <Route element={<RequireAuth role='admin' />}>
            <Route
              path='admin'
              element={<AdminLayout />}
            >
              <Route
                index
                element={<Dashboard />}
              />
              <Route
                path='blogs'
                element={<AdminBlogs />}
              />
              <Route
                path='blogs/new'
                element={<BlogEditor />}
              />
              <Route
                path='blogs/:slug/edit'
                element={<BlogEditor />}
              />
              <Route
                path='comments'
                element={<AdminComments />}
              />
              <Route
                path='users'
                element={<AdminUsers />}
              />
            </Route>
          </Route>

          <Route element={<SiteLayout />}>
            <Route
              index
              element={<Home />}
            />
            <Route
              path='blogs'
              element={<Blogs />}
            />
            <Route
              path='blogs/:slug'
              element={<BlogDetail />}
            />
            <Route
              path='about'
              element={<About />}
            />
            <Route
              path='contact'
              element={<Contact />}
            />
            <Route
              path='terms'
              element={<Terms />}
            />
            <Route
              path='privacy'
              element={<Privacy />}
            />
            <Route element={<RequireAuth />}>
              <Route
                path='settings'
                element={<Settings />}
              />
            </Route>
            <Route
              path='*'
              element={<NotFound />}
            />
          </Route>
        </Routes>
      </Suspense>
      <Toaster theme={useIsDark() ? 'dark' : 'light'} />
    </AuthProvider>
  </QueryClientProvider>
);
