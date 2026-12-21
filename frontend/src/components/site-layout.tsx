import { Menu as MenuIcon } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { Avatar, Logo, ThemeToggle } from '@/components/ui/misc';
import { UserMenu } from '@/components/user-menu';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/blogs', label: 'Blog' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const Header = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  return (
    <header className='bg-background sticky top-0 z-40 border-b'>
      <div className='container flex h-16 items-center gap-2'>
        <Logo />
        <nav
          aria-label='Main'
          className='ml-5 hidden gap-1 md:flex'
        >
          {LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'hover:bg-accent rounded-md px-4 py-2 text-sm font-medium transition-colors',
                  isActive && 'bg-accent',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className='ml-auto flex items-center gap-2'>
          {!loading && !user && (
            <div className='hidden gap-2 md:flex'>
              <Button
                variant='outline'
                asChild
              >
                <Link to='/login'>Login</Link>
              </Button>
              <Button asChild>
                <Link to='/signup'>Get Started</Link>
              </Button>
            </div>
          )}
          <ThemeToggle />
          {user && (
            <UserMenu
              trigger={
                <button
                  aria-label='Account menu'
                  className='cursor-pointer'
                >
                  <Avatar
                    user={user}
                    className='size-8 text-xs'
                  />
                </button>
              }
            />
          )}
          <Menu
            trigger={
              <Button
                variant='ghost'
                size='icon'
                aria-label='Open menu'
                className='md:hidden'
              >
                <MenuIcon />
              </Button>
            }
          >
            {LINKS.map(({ to, label }) => (
              <MenuItem
                key={to}
                onSelect={() => navigate(to)}
              >
                {label}
              </MenuItem>
            ))}
            {!user && (
              <>
                <MenuSeparator />
                <MenuItem onSelect={() => navigate('/login')}>Login</MenuItem>
                <MenuItem onSelect={() => navigate('/signup')}>
                  Get Started
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
      </div>
    </header>
  );
};

export const SiteLayout = () => (
  <div className='flex min-h-dvh flex-col'>
    <Header />
    <main className='grow'>
      <Outlet />
    </main>
    <footer className='border-t'>
      <div className='text-muted-foreground container flex flex-wrap justify-between gap-x-6 gap-y-2 py-6 text-sm'>
        <p>© {new Date().getFullYear()} Bitblog, deployed with Argo CD</p>
        <nav
          aria-label='Legal'
          className='flex gap-4'
        >
          <Link to='/terms'>Terms</Link>
          <Link to='/privacy'>Privacy</Link>
        </nav>
      </div>
    </footer>
  </div>
);
