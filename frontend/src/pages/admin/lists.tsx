import { useState } from 'react';

import { BlogTable } from '@/components/blog-table';
import { CommentItem } from '@/components/comment-item';
import { Pagination, QueryState } from '@/components/ui/misc';
import { UserCard } from '@/components/user-card';
import { useBlogs, useComments, useUsers } from '@/lib/queries';

const LIMIT = 20;

export const AdminBlogs = () => {
  const [offset, setOffset] = useState(0);
  const query = useBlogs({ limit: LIMIT, offset, status: 'all' });
  const { blogs = [], total = 0 } = query.data ?? {};
  return (
    <>
      <h1 className='section-title'>All Blogs</h1>
      <QueryState
        query={query}
        isEmpty={!blogs.length}
        empty='No blogs yet.'
      >
        <BlogTable blogs={blogs} />
      </QueryState>
      <Pagination {...{ total, limit: LIMIT, offset, onChange: setOffset }} />
    </>
  );
};

export const AdminComments = () => {
  const [offset, setOffset] = useState(0);
  const query = useComments({ limit: LIMIT, offset });
  const { comments = [], total = 0 } = query.data ?? {};
  return (
    <>
      <h1 className='section-title'>Comments</h1>
      <QueryState
        query={query}
        isEmpty={!comments.length}
        empty='No comments yet.'
      >
        <ul>
          {comments.map((comment) => (
            <CommentItem
              key={comment._id}
              comment={comment}
              showBlog
            />
          ))}
        </ul>
      </QueryState>
      <Pagination {...{ total, limit: LIMIT, offset, onChange: setOffset }} />
    </>
  );
};

export const AdminUsers = () => {
  const [offset, setOffset] = useState(0);
  const query = useUsers({ limit: LIMIT, offset });
  const { users = [], total = 0 } = query.data ?? {};
  return (
    <>
      <h1 className='section-title'>Users</h1>
      <QueryState query={query}>
        <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
          {users.map((user) => (
            <UserCard
              key={user._id}
              user={user}
            />
          ))}
        </div>
      </QueryState>
      <Pagination {...{ total, limit: LIMIT, offset, onChange: setOffset }} />
    </>
  );
};
