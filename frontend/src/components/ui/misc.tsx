import { ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router';

import logoDark from '@/assets/logo-dark.svg';
import logoLight from '@/assets/logo-light.svg';
import { Button } from '@/components/ui/button';
import { toggleTheme, useIsDark } from '@/lib/theme';
import { cn, nameOf } from '@/lib/utils';

import type { ReactNode } from 'react';
import type { Author } from '@/lib/types';

export const Logo = () => (
  <Link
    to='/'
    className='shrink-0'
  >
    <img
      src={useIsDark() ? logoLight : logoDark}
      alt='Bitblog'
      width={115}
      height={33}
    />
  </Link>
);

export const ThemeToggle = () => {
  const isDark = useIsDark();
  return (
    <Button
      variant='ghost'
      size='icon'
      aria-label='Toggle theme'
      onClick={toggleTheme}
    >
      {isDark ? <Moon /> : <Sun />}
    </Button>
  );
};

const COLORS = [
  '#7b3f98',
  '#1557c0',
  '#b02a30',
  '#ad1a72',
  '#3d6b2e',
  '#8a4b08',
];

/** Initials on a colour that is always the same for one user; a dot for deleted accounts. */
export const Avatar = ({
  user,
  className,
}: {
  user: Author | null;
  className?: string;
}) => {
  const sum = [...(user?._id ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0);
  const initials = user
    ? nameOf(user)
        .replace(/^user-/, '')
        .split(' ')
        .map((word) => word[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '•';
  return (
    <span
      aria-hidden
      style={{
        backgroundColor: user ? COLORS[sum % COLORS.length] : '#3d6b2e',
      }}
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-md text-sm text-white',
        className,
      )}
    >
      {initials}
    </span>
  );
};

export const Badge = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
      className,
    )}
  >
    {children}
  </span>
);

interface PaginationProps {
  total: number;
  limit: number;
  offset: number;
  onChange: (offset: number) => void;
}

export const Pagination = ({
  total,
  limit,
  offset,
  onChange,
}: PaginationProps) => {
  if (total <= limit) return null;
  const page = offset / limit + 1;
  const pages = Math.ceil(total / limit);

  const go = (next: number) => {
    onChange((next - 1) * limit);
    window.scrollTo({ top: 0 });
  };
  return (
    <nav
      aria-label='Pagination'
      className='mt-8 flex items-center justify-center gap-4 text-sm'
    >
      <Button
        variant='outline'
        disabled={page === 1}
        onClick={() => go(page - 1)}
      >
        <ChevronLeft /> Previous
      </Button>
      <span>
        Page {page} of {pages}
      </span>
      <Button
        variant='outline'
        disabled={page === pages}
        onClick={() => go(page + 1)}
      >
        Next <ChevronRight />
      </Button>
    </nav>
  );
};

/** Loading, error and empty states of a list, or its content. */
export const QueryState = ({
  query,
  isEmpty,
  empty,
  children,
}: {
  query: { isPending: boolean; error: Error | null };
  isEmpty?: boolean;
  empty?: string;
  children: ReactNode;
}) => {
  const note = 'text-muted-foreground py-16 text-center';
  if (query.isPending) {
    return (
      <p
        role='status'
        className={note}
      >
        Loading…
      </p>
    );
  }
  if (query.error) {
    return (
      <p
        role='alert'
        className={note}
      >
        {query.error.message}
      </p>
    );
  }
  return isEmpty ? <p className={note}>{empty}</p> : children;
};
