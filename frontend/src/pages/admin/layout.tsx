import {
  ChevronsUpDown,
  LayoutDashboard,
  MessageSquare,
  PanelLeft,
  Plus,
  TextAlignStart,
  User as UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { Button } from '@/components/ui/button';
import { Avatar, Logo, ThemeToggle } from '@/components/ui/misc';
import { UserMenu } from '@/components/user-menu';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/blogs', label: 'Blogs', icon: TextAlignStart },
  { to: '/admin/comments', label: 'Comments', icon: MessageSquare },
  { to: '/admin/users', label: 'Users', icon: UserIcon },
];

const isDesktop = () => window.matchMedia('(min-width: 768px)').matches;

const titleOf = (path: string) => {
  if (path.endsWith('/new')) return 'Write a blog';
  if (path.endsWith('/edit')) return 'Edit blog';
  return LINKS.find(({ to }) => to === path)?.label ?? 'Dashboard';
};

export const AdminLayout = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(isDesktop);
  const closeOnMobile = () => setOpen(isDesktop());

  return (
    <div className={cn('min-h-dvh', open && 'md:pl-64')}>
      <aside
        inert={!open}
        className={cn(
          'bg-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col p-2 transition-transform',
          !open && '-translate-x-full',
        )}
      >
        <div className='flex h-14 items-center px-2'>
          <Logo />
        </div>
        <p className='text-muted-foreground px-2 py-2 text-xs'>Main Menu</p>
        <nav
          aria-label='Admin'
          className='grid gap-1'
        >
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              onClick={closeOnMobile}
              className={({ isActive }) =>
                cn(
                  'text-sidebar-foreground hover:bg-sidebar-accent flex h-8 items-center gap-2 rounded-md px-2 text-sm',
                  isActive && 'bg-sidebar-accent font-medium',
                )
              }
            >
              <Icon size={16} /> {label}
            </NavLink>
          ))}
        </nav>
        {user && (
          <UserMenu
            trigger={
              <button className='hover:bg-sidebar-accent mt-auto flex cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm'>
                <Avatar
                  user={user}
                  className='size-8 text-xs'
                />
                <span className='min-w-0 grow'>
                  <span className='block truncate font-medium'>
                    {user.username}
                  </span>
                  <span className='text-muted-foreground block truncate text-xs'>
                    {user.email}
                  </span>
                </span>
                <ChevronsUpDown size={16} />
              </button>
            }
          />
        )}
      </aside>
      {open && (
        <button
          aria-label='Close sidebar'
          className='fixed inset-0 z-40 bg-black/50 md:hidden'
          onClick={() => setOpen(false)}
        />
      )}

      <header className='bg-background sticky top-0 z-30 flex h-16 items-center gap-3 px-4'>
        <Button
          variant='ghost'
          size='icon'
          aria-label='Toggle sidebar'
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <PanelLeft />
        </Button>
        <span className='bg-border h-4 w-px' />
        <span className='text-sm'>{titleOf(pathname)}</span>
        <div className='ml-auto flex items-center gap-2'>
          <Button asChild>
            <Link to='/admin/blogs/new'>
              <Plus /> Write a blog
            </Link>
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <main className='container py-4 pb-10'>
        <Outlet />
      </main>
    </div>
  );
};
