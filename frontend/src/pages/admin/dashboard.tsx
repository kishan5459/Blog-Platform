import {
  MessageSquare,
  TextAlignStart,
  User as UserIcon,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';

import { BlogTable } from '@/components/blog-table';
import { CommentItem } from '@/components/comment-item';
import { QueryState } from '@/components/ui/misc';
import { UserCard } from '@/components/user-card';
import { useBlogs, useComments, useUsers } from '@/lib/queries';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

const CardTitle = ({
  icon: Icon,
  text,
}: {
  icon: LucideIcon;
  text: string;
}) => (
  <h2 className='flex items-center gap-3 text-lg'>
    <span className='bg-muted text-muted-foreground grid size-8 place-items-center rounded-md'>
      <Icon size={18} />
    </span>
    {text}
  </h2>
);

const Stat = ({
  icon,
  text,
  value,
}: {
  icon: LucideIcon;
  text: string;
  value?: number;
}) => (
  <div className='rounded-xl border p-4 shadow-sm'>
    <CardTitle
      icon={icon}
      text={text}
    />
    <p className='mt-4 text-3xl'>{value ?? '–'}</p>
  </div>
);

const Panel = ({
  icon,
  text,
  to,
  className,
  children,
}: {
  icon: LucideIcon;
  text: string;
  to: string;
  className?: string;
  children: ReactNode;
}) => (
  <section className={cn('min-w-0 rounded-xl border p-4 shadow-sm', className)}>
    <div className='mb-4 flex items-center justify-between'>
      <CardTitle
        icon={icon}
        text={text}
      />
      <Link
        to={to}
        aria-label={`See all: ${text}`}
        className='text-primary text-sm font-medium hover:underline'
      >
        See all
      </Link>
    </div>
    {children}
  </section>
);

export const Dashboard = () => {
  const blogs = useBlogs({ limit: 5, status: 'all' });
  const comments = useComments({ limit: 5 });
  const users = useUsers({ limit: 5 });

  return (
    <>
      <h1 className='section-title'>Dashboard</h1>
      <div className='grid gap-4 lg:grid-cols-3'>
        <Stat
          icon={TextAlignStart}
          text='Total Articles'
          value={blogs.data?.total}
        />
        <Stat
          icon={MessageSquare}
          text='Total Comments'
          value={comments.data?.total}
        />
        <Stat
          icon={UserIcon}
          text='Total Users'
          value={users.data?.total}
        />

        <Panel
          icon={TextAlignStart}
          text='Recent Articles'
          to='/admin/blogs'
          className='lg:col-span-3'
        >
          <QueryState
            query={blogs}
            isEmpty={!blogs.data?.total}
            empty='No blogs yet.'
          >
            <BlogTable blogs={blogs.data?.blogs ?? []} />
          </QueryState>
        </Panel>
        <Panel
          icon={MessageSquare}
          text='Recent Comments'
          to='/admin/comments'
          className='lg:col-span-2'
        >
          <QueryState
            query={comments}
            isEmpty={!comments.data?.total}
            empty='No comments yet.'
          >
            <ul>
              {comments.data?.comments.map((comment) => (
                <CommentItem
                  key={comment._id}
                  comment={comment}
                  showBlog
                />
              ))}
            </ul>
          </QueryState>
        </Panel>
        <Panel
          icon={UserIcon}
          text='Latest Users'
          to='/admin/users'
        >
          <QueryState query={users}>
            <div className='grid gap-2'>
              {users.data?.users.map((user) => (
                <UserCard
                  key={user._id}
                  user={user}
                />
              ))}
            </div>
          </QueryState>
        </Panel>
      </div>
    </>
  );
};
