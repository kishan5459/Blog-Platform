import { DropdownMenu } from 'radix-ui';

import { cn } from '@/lib/utils';

import type { ComponentProps, ReactNode } from 'react';

export const Menu = ({
  trigger,
  children,
  ...props
}: { trigger: ReactNode } & ComponentProps<typeof DropdownMenu.Content>) => (
  <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align='end'
        sideOffset={4}
        className='bg-popover text-popover-foreground animate-in fade-in-0 zoom-in-95 z-50 min-w-32 rounded-md border p-1 shadow-md'
        {...props}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);

export const MenuItem = ({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Item>) => (
  <DropdownMenu.Item
    className={cn(
      'data-highlighted:bg-accent flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none [&_svg]:size-4',
      className,
    )}
    {...props}
  />
);

export const MenuSeparator = () => (
  <DropdownMenu.Separator className='bg-border -mx-1 my-1 h-px' />
);
