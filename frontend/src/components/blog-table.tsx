import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { Avatar, Badge } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/queries';
import { cn, excerpt, nameOf, timeAgo } from '@/lib/utils';

import type { Blog } from '@/lib/types';

const StatusBadge = ({ status }: Pick<Blog, 'status'>) => (
  <Badge
    className={
      status === 'published'
        ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
        : 'text-muted-foreground'
    }
  >
    <span
      className={cn(
        'size-1.5 rounded-full',
        status === 'published' ? 'bg-emerald-500' : 'bg-muted-foreground',
      )}
    />
    {status === 'published' ? 'Published' : 'Draft'}
  </Badge>
);

const Row = ({ blog }: { blog: Blog }) => {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const isPublished = blog.status === 'published';

  const setStatus = useApiMutation(
    () =>
      api.put(`/blogs/${blog.slug}`, {
        status: isPublished ? 'draft' : 'published',
      }),
    isPublished ? 'Moved to drafts' : 'Blog published',
  );
  const remove = useApiMutation(
    () => api.delete(`/blogs/${blog._id}`),
    'Blog deleted',
  );

  return (
    <tr className='border-b last:border-b-0'>
      <td className='p-3'>
        <div className='flex max-w-lg min-w-72 items-center gap-4'>
          <img
            src={blog.banner.url}
            alt=''
            className='h-16 w-28 shrink-0 rounded-md object-cover'
          />
          <div className='min-w-0'>
            <Link
              to={`/blogs/${blog.slug}`}
              className='line-clamp-1 font-medium hover:underline'
            >
              {blog.title}
            </Link>
            <p className='text-muted-foreground mt-1 line-clamp-2'>
              {excerpt(blog.content)}
            </p>
          </div>
        </div>
      </td>
      <td className='p-3'>
        <div className='flex items-center gap-2 whitespace-nowrap'>
          <Avatar
            user={blog.author}
            className='size-6 text-[10px]'
          />
          {blog.author ? nameOf(blog.author) : 'Unknown'}
        </div>
      </td>
      <td className='p-3'>
        <StatusBadge status={blog.status} />
      </td>
      <td className='p-3 whitespace-nowrap'>{timeAgo(blog.updatedAt)}</td>
      <td className='p-3'>
        <Menu
          trigger={
            <Button
              variant='ghost'
              size='icon'
              aria-label={`Actions for ${blog.title}`}
            >
              <Ellipsis />
            </Button>
          }
        >
          <MenuItem onSelect={() => navigate(`/admin/blogs/${blog.slug}/edit`)}>
            Edit
          </MenuItem>
          <MenuItem onSelect={() => setStatus.mutate()}>
            {isPublished ? 'Unpublish' : 'Publish'}
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => setConfirming(true)}>Delete</MenuItem>
        </Menu>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title='Delete Blog Post?'
          description='This action cannot be undone. Are you sure you want to delete this blog post permanently?'
          onConfirm={() => remove.mutate()}
        />
      </td>
    </tr>
  );
};

export const BlogTable = ({ blogs }: { blogs: Blog[] }) => (
  <div className='relative overflow-x-auto'>
    <table className='w-full text-left text-sm'>
      <thead className='bg-muted'>
        <tr className='[&>th]:p-3 [&>th]:font-medium'>
          <th className='rounded-l-md'>Blog</th>
          <th>Author</th>
          <th>Status</th>
          <th>Last update</th>
          <th className='rounded-r-md'>
            <span className='sr-only'>Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {blogs.map((blog) => (
          <Row
            key={blog._id}
            blog={blog}
          />
        ))}
      </tbody>
    </table>
  </div>
);
