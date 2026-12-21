import { Slot } from 'radix-ui';

import { cn } from '@/lib/utils';

import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs',
  outline: 'bg-background hover:bg-accent border shadow-xs',
  secondary:
    'bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-xs',
  ghost: 'hover:bg-accent',
};
const SIZES = { md: 'h-9 px-4', sm: 'h-8 px-3', icon: 'size-9' };

type Props = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  /** Style the child element (usually a link) as a button */
  asChild?: boolean;
};

export const Button = ({
  variant = 'primary',
  size = 'md',
  asChild,
  className,
  ...props
}: Props) => {
  const Component = asChild ? Slot.Root : 'button';
  return (
    <Component
      type={asChild ? undefined : 'button'}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
};
