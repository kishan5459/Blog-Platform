import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Avatar, Badge } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation } from '@/lib/queries';
import { nameOf, timeAgo } from '@/lib/utils';

import type { User } from '@/lib/types';

export const UserCard = ({ user }: { user: User }) => {
  const { user: me } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const remove = useApiMutation(
    () => api.delete(`/users/${user._id}`),
    'User deleted',
  );

  return (
    <article className='group flex gap-4 rounded-xl border p-4 shadow-sm'>
      <Avatar user={user} />
      <div className='min-w-0 grow text-sm'>
        <p className='flex items-center gap-2 text-base font-medium'>
          <span className='truncate'>{nameOf(user)}</span>
          {user.role === 'admin' && <Badge>Admin</Badge>}
        </p>
        <p className='text-muted-foreground truncate'>{user.email}</p>
        <p className='text-muted-foreground mt-2 text-xs'>
          Joined {timeAgo(user.createdAt)}
        </p>
      </div>
      {user._id !== me?._id && (
        <Button
          variant='ghost'
          size='icon'
          aria-label={`Delete ${user.email}`}
          onClick={() => setConfirming(true)}
          className='md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100'
        >
          <Trash2 />
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete User Account: ${user.email}?`}
        description='Are you sure you want to delete this user account? This action is permanent and cannot be undone. Their posts will be removed too.'
        onConfirm={() => remove.mutate()}
      />
    </article>
  );
};
