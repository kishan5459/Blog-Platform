import { Link } from 'react-router';

import { cn, excerpt, nameOf, timeAgo } from '@/lib/utils';

import type { Blog } from '@/lib/types';

const LAYOUT = {
  default: { card: '', image: 'aspect-[21/9]', title: 'text-lg' },
  large: { card: '', image: 'aspect-[21/9]', title: 'text-2xl' },
  row: {
    card: 'sm:grid sm:grid-cols-[9fr_11fr] sm:items-center',
    image: 'aspect-[21/9]',
    title: 'text-base leading-snug',
  },
};

interface Props {
  blog: Blog;
  layout?: keyof typeof LAYOUT;
}

export const BlogCard = ({ blog, layout = 'default' }: Props) => {
  const style = LAYOUT[layout];
  return (
    <article
      className={cn(
        'group relative h-full rounded-xl border p-2 shadow-sm transition-shadow hover:shadow-lg',
        style.card,
      )}
    >
      <img
        src={blog.banner.url}
        alt=''
        width={blog.banner.width}
        height={blog.banner.height}
        loading='lazy'
        className={cn('w-full rounded-lg object-cover', style.image)}
      />
      <div className={cn('p-4', layout === 'row' && 'py-2')}>
        <p className='text-muted-foreground text-sm'>
          {blog.author ? nameOf(blog.author) : 'Unknown author'}
          <span className='mx-2'>•</span>
          {timeAgo(blog.publishedAt)}
        </p>
        <h3 className={cn('my-2 line-clamp-2 font-semibold', style.title)}>
          {/* The link covers the whole card */}
          <Link
            to={`/blogs/${blog.slug}`}
            className='after:absolute after:inset-0 after:rounded-xl'
          >
            {blog.title}
          </Link>
        </h3>
        <p className='text-muted-foreground line-clamp-2 text-sm'>
          {excerpt(blog.content)}
        </p>
      </div>
    </article>
  );
};
