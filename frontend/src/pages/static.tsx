import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

import type { ReactNode } from 'react';

const REPO = 'https://github.com/kishan5459/blog-platform';

const Text = ({ title, children }: { title: string; children: ReactNode }) => (
  <article className='section container max-w-3xl!'>
    <title>{`${title} | Bitblog`}</title>
    <div className='tiptap'>
      <h1>{title}</h1>
      {children}
    </div>
  </article>
);

export const About = () => (
  <Text title='About Bitblog'>
    <p>
      Bitblog is a full-stack blog platform. Anyone can read the articles,
      registered users can like and comment, and admins write and manage posts
      from a dashboard.
    </p>
    <h2>How it is built</h2>
    <ul>
      <li>React, TypeScript and Tailwind CSS in the browser</li>
      <li>Node.js and Express for the REST API</li>
      <li>MongoDB for data and Redis for caching</li>
      <li>Docker images for the frontend and the backend</li>
    </ul>
  </Text>
);

export const Contact = () => (
  <Text title='Contact'>
    <p>
      Found a problem or have an idea for an article? The best way to reach us
      is to open an issue on GitHub.
    </p>
    <p>
      <a
        href={`${REPO}/issues`}
        target='_blank'
        rel='noreferrer'
      >
        Open an issue
      </a>
    </p>
  </Text>
);

export const Terms = () => (
  <Text title='Terms of Service'>
    <p>
      Bitblog is a demonstration project. It is provided as is, without any
      warranty, and accounts or content may be removed at any time.
    </p>
    <p>Do not post anything unlawful, abusive or private.</p>
  </Text>
);

export const Privacy = () => (
  <Text title='Privacy Policy'>
    <p>
      We store your email address, your hashed password and the profile details
      you add. Other readers see your name and username, never your email.
    </p>
    <p>
      One cookie keeps you logged in. There is no tracking or advertising. You
      can delete your account at any time in Settings.
    </p>
  </Text>
);

export const NotFound = () => (
  <section className='container py-24 text-center'>
    <title>Page not found | Bitblog</title>
    <h1 className='text-3xl font-semibold'>Page not found</h1>
    <p className='text-muted-foreground my-4'>
      The page may have been moved or deleted.
    </p>
    <Button asChild>
      <Link to='/'>Go home</Link>
    </Button>
  </section>
);
