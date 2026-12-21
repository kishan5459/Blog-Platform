import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { BlogCard } from '@/components/blog-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QueryState } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { useApiMutation, useBlogs } from '@/lib/queries';

const RECENT = 4;

const Hero = () => {
  const [email, setEmail] = useState('');
  const subscribe = useApiMutation(
    () => api.post('/newsletter', { email }),
    'Thanks for subscribing!',
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    subscribe.mutate(undefined, { onSuccess: () => setEmail('') });
  };
  return (
    <section className='container py-16 text-center md:py-20'>
      <h1 className='text-3xl font-semibold text-balance md:text-5xl'>
        Mastering the Craft, One Bit at a Time.
      </h1>
      <p className='text-muted-foreground mx-auto mt-5 max-w-5xl text-balance md:text-xl'>
        This blog is built on a simple principle: the best way to understand a
        topic is to explain it. Follow along through a growing library of
        articles that break down the complexities of modern web development.
      </p>
      <form
        onSubmit={submit}
        className='mx-auto mt-8 flex max-w-md gap-2'
      >
        <Input
          type='email'
          required
          aria-label='Email'
          autoComplete='email'
          placeholder='Enter your email'
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button
          type='submit'
          disabled={subscribe.isPending}
        >
          Subscribe
        </Button>
      </form>
    </section>
  );
};

export const Home = () => {
  const query = useBlogs({ limit: 13 });
  const blogs = query.data?.blogs ?? [];
  const [latest, ...others] = blogs;
  const recent = others.slice(0, RECENT - 1);
  const rest = blogs.slice(RECENT);

  return (
    <>
      <Hero />
      <QueryState
        query={query}
        isEmpty={!latest}
        empty='No posts yet.'
      >
        {latest && (
          <section className='section container'>
            <h2 className='section-title'>Recent blog posts</h2>
            <div className='grid gap-4 lg:grid-cols-2'>
              <BlogCard
                blog={latest}
                layout='large'
              />
              <div className='grid content-start gap-4'>
                {recent.map((blog) => (
                  <BlogCard
                    key={blog._id}
                    blog={blog}
                    layout='row'
                  />
                ))}
              </div>
            </div>
          </section>
        )}
        {rest.length > 0 && (
          <section className='section container'>
            <h2 className='section-title'>All blog posts</h2>
            <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
              {rest.map((blog) => (
                <BlogCard
                  key={blog._id}
                  blog={blog}
                />
              ))}
            </div>
            <div className='mt-8 text-center'>
              <Button asChild>
                <Link to='/blogs'>See all blogs</Link>
              </Button>
            </div>
          </section>
        )}
      </QueryState>
    </>
  );
};
