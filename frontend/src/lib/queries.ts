import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

import type { Blog, Comment, Page, User } from '@/lib/types';

interface ListOptions {
  limit: number;
  offset?: number;
}

const showError = (error: Error) => toast.error(error.message);

export const useBlogs = ({
  limit,
  offset = 0,
  status = 'published',
}: ListOptions & { status?: 'published' | 'all' }) =>
  useQuery({
    queryKey: ['blogs', { limit, offset, status }],
    queryFn: () =>
      api.get<Page<'blogs', Blog>>(
        `/blogs?limit=${limit}&offset=${offset}&status=${status}`,
      ),
    placeholderData: keepPreviousData,
  });

const fetchBlog = async (slug: string) =>
  (await api.get<{ blog: Blog }>(`/blogs/${encodeURIComponent(slug)}`)).blog;

export const useBlog = (slug: string) =>
  useQuery({ queryKey: ['blogs', slug], queryFn: () => fetchBlog(slug) });

/** Always loads a fresh copy: the editor must not start from cached content. */
export const useBlogForEdit = (slug: string) =>
  useQuery({
    queryKey: ['blog-edit', slug],
    queryFn: () => fetchBlog(slug),
    enabled: Boolean(slug),
    gcTime: 0,
  });

export const useBlogComments = (slug: string) =>
  useQuery({
    queryKey: ['comments', slug],
    queryFn: async () =>
      (
        await api.get<{ comments: Comment[] }>(
          `/comments/blog/${encodeURIComponent(slug)}`,
        )
      ).comments,
  });

export const useComments = ({ limit, offset = 0 }: ListOptions) =>
  useQuery({
    queryKey: ['comments', { limit, offset }],
    queryFn: () =>
      api.get<Page<'comments', Comment>>(
        `/comments?limit=${limit}&offset=${offset}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useUsers = ({ limit, offset = 0 }: ListOptions) =>
  useQuery({
    queryKey: ['users', { limit, offset }],
    queryFn: () =>
      api.get<Page<'users', User>>(`/users?limit=${limit}&offset=${offset}`),
    placeholderData: keepPreviousData,
  });

/** Run an API call, refresh every list that may show the result, and report errors. */
export const useApiMutation = <TInput = void, TResult = unknown>(
  mutationFn: (input: TInput) => Promise<TResult>,
  success?: string,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (success) toast.success(success);
      return queryClient.invalidateQueries();
    },
    onError: showError,
  });
};

export type LikeTarget = 'blog' | 'comment';

export const useLikes = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['likes', user?._id],
    queryFn: () => api.get<{ blogs: string[]; comments: string[] }>('/likes'),
    enabled: Boolean(user),
  });

  const isLiked = (target: LikeTarget, id: string) =>
    data?.[`${target}s`].includes(id) ?? false;

  const { mutate, isPending } = useApiMutation(
    ({ target, id }: { target: LikeTarget; id: string }) =>
      isLiked(target, id)
        ? api.delete(`/likes/${target}/${id}`)
        : api.post(`/likes/${target}/${id}`),
  );

  const toggle = (target: LikeTarget, id: string) =>
    user ? mutate({ target, id }) : navigate('/login');

  return { isLiked, toggle, isPending };
};
