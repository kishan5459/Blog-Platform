import { useSearchParams } from 'react-router';

import { BlogCard } from '@/components/blog-card';
import { Pagination, QueryState } from '@/components/ui/misc';
import { useBlogs } from '@/lib/queries';

const LIMIT = 12;

export const Blogs = () => {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const offset = (page - 1) * LIMIT;
  const query = useBlogs({ limit: LIMIT, offset });
  const blogs = query.data?.blogs ?? [];

  return (
    <section className='section container'>
      <h1 className='section-title'>All blog posts</h1>
      <QueryState
        query={query}
        isEmpty={!blogs.length}
        empty='No posts here.'
      >
        <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
          {blogs.map((blog) => (
            <BlogCard
              key={blog._id}
              blog={blog}
            />
          ))}
        </div>
      </QueryState>
      <Pagination
        total={query.data?.total ?? 0}
        limit={LIMIT}
        offset={offset}
        onChange={(next) => setParams({ page: String(next / LIMIT + 1) })}
      />
    </section>
  );
};
