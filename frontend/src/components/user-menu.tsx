import { LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';

import { Menu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { useAuth } from '@/lib/auth';

import type { ReactNode } from 'react';

export const UserMenu = ({ trigger }: { trigger: ReactNode }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <Menu trigger={trigger}>
      <div className='px-2 py-1.5 text-sm'>
        <p className='font-medium'>{user?.username}</p>
        <p className='text-muted-foreground text-xs'>{user?.email}</p>
      </div>
      <MenuSeparator />
      {user?.role === 'admin' && (
        <MenuItem onSelect={() => navigate('/admin')}>
          <LayoutDashboard /> Dashboard
        </MenuItem>
      )}
      <MenuItem onSelect={() => navigate('/settings')}>
        <Settings /> Settings
      </MenuItem>
      <MenuItem
        onSelect={() => {
          navigate('/'); // first, or the route guard would open the login page
          void signOut();
        }}
      >
        <LogOut /> Log out
      </MenuItem>
    </Menu>
  );
};
