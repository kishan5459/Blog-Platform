import { AlertDialog } from 'radix-ui';

import { Button } from '@/components/ui/button';

import type { ReactNode } from 'react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  onConfirm: () => void;
}

export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
}: Props) => (
  <AlertDialog.Root
    open={open}
    onOpenChange={onOpenChange}
  >
    <AlertDialog.Portal>
      <AlertDialog.Overlay className='animate-in fade-in-0 fixed inset-0 z-50 bg-black/50' />
      <AlertDialog.Content className='bg-background animate-in fade-in-0 zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-1/2 rounded-lg border p-6 shadow-lg'>
        <AlertDialog.Title className='text-lg font-semibold break-words'>
          {title}
        </AlertDialog.Title>
        <AlertDialog.Description className='text-muted-foreground mt-2 text-sm'>
          {description}
        </AlertDialog.Description>
        <div className='mt-4 flex justify-end gap-2'>
          <AlertDialog.Cancel asChild>
            <Button variant='outline'>Cancel</Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action asChild>
            <Button onClick={onConfirm}>Delete</Button>
          </AlertDialog.Action>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
);
