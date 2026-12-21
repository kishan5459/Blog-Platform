import DOMPurify from 'dompurify';
import { Eye, Heart, MessageSquare, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';

import { CommentItem } from '@/components/comment-item';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Avatar, Badge, QueryState } from '@/components/ui/misc';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  useApiMutation,
  useBlog,
  useBlogComments,
  useLikes,
} from '@/lib/queries';
import { cn, nameOf, readingTime } from '@/lib/utils';
import { NotFound } from '@/pages/static';

import type { Blog } from '@/lib/types';

const Comments = ({ blog }: { blog: Blog }) => {
  const { user } = useAuth();
  const query = useBlogComments(blog.slug);
  const [content, setContent] = useState('');
  const add = useApiMutation(
    () => api.post(`/comments/blog/${blog._id}`, { content }),
    'Comment added',
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(undefined, { onSuccess: () => setContent('') });
  };
  return (
    <section
      id='comments'
      className='mt-12'
    >
      <h2 className='section-title'>Comments ({blog.commentsCount})</h2>
      {user ? (
        <form
          onSubmit={submit}
          className='grid gap-3'
        >
          <Textarea
            aria-label='Comment'
            placeholder='Share your thoughts'
            maxLength={1000}
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
          <Button
            type='submit'
            className='justify-self-end'
            disabled={!content.trim() || add.isPending}
          >
            Post comment
          </Button>
        </form>
      ) : (
        <p className='text-muted-foreground'>
          <Link
            to='/login'
            state={{ from: `/blogs/${blog.slug}` }}
            className='text-foreground underline underline-offset-4'
          >
            Log in
          </Link>{' '}
          to join the discussion.
        </p>
      )}
      <QueryState
        query={query}
        isEmpty={!query.data?.length}
        empty='No comments yet.'
      >
        <ul className='mt-4'>
          {query.data?.map((comment) => (
            <CommentItem
              key={comment._id}
              comment={comment}
            />
          ))}
        </ul>
      </QueryState>
    </section>
  );
};

const Article = ({ blog }: { blog: Blog }) => {
  const { isLiked, toggle, isPending } = useLikes();
  const liked = isLiked('blog', blog._id);
  // The API sanitizes too; this also protects against older stored content
  const html = useMemo(() => DOMPurify.sanitize(blog.content), [blog.content]);

  useEffect(() => {
    if (blog.status !== 'published') return;
    api.post(`/blogs/${blog.slug}/view`).catch(() => {}); // only a counter
  }, [blog.slug, blog.status]);

  const share = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast.success('Link copied');
  };
  return (
    <article className='section container max-w-3xl!'>
      <title>{`${blog.title} | Bitblog`}</title>
      {blog.status === 'draft' && <Badge className='mb-4'>Draft</Badge>}
      <h1 className='text-3xl font-semibold text-balance md:text-4xl'>
        {blog.title}
      </h1>
      <div className='my-6 flex flex-wrap items-center gap-3 text-sm'>
        <Avatar user={blog.author} />
        <div className='grow'>
          <p className='font-medium'>
            {blog.author ? nameOf(blog.author) : 'Unknown author'}
          </p>
          <p className='text-muted-foreground'>
            {new Date(blog.publishedAt).toLocaleDateString('en', {
              dateStyle: 'long',
            })}
            <span className='mx-2'>•</span>
            {readingTime(blog.content)} min read
          </p>
        </div>
        {blog.status === 'published' && (
          <div className='flex items-center gap-1'>
            <span className='text-muted-foreground flex items-center gap-2 px-2'>
              <Eye
                size={16}
                aria-label='Views'
              />{' '}
              {blog.viewsCount}
            </span>
            <Button
              variant='ghost'
              size='sm'
              aria-label='Like post'
              aria-pressed={liked}
              disabled={isPending}
              onClick={() => toggle('blog', blog._id)}
            >
              <Heart className={cn(liked && 'fill-primary text-primary')} />
              {blog.likesCount}
            </Button>
            <Button
              variant='ghost'
              size='sm'
              asChild
            >
              <a
                href='#comments'
                aria-label='Go to comments'
              >
                <MessageSquare /> {blog.commentsCount}
              </a>
            </Button>
            <Button
              variant='ghost'
              size='sm'
              aria-label='Copy link'
              onClick={share}
            >
              <Share2 />
            </Button>
          </div>
        )}
      </div>
      <img
        src={blog.banner.url}
        alt=''
        width={blog.banner.width}
        height={blog.banner.height}
        className='mb-8 w-full rounded-xl'
      />
      <div
        className='tiptap'
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {blog.status === 'published' && <Comments blog={blog} />}
    </article>
  );
};

export const BlogDetail = () => {
  const { slug = '' } = useParams();
  const query = useBlog(slug);

  if (query.error instanceof ApiError && query.error.status === 404) {
    return <NotFound />;
  }
  return (
    <QueryState query={query}>
      {query.data && (
        <Article
          key={slug}
          blog={query.data}
        />
      )}
    </QueryState>
  );
};
