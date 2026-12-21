import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';

import { cn } from '@/lib/utils';

const style =
  'border-input placeholder:text-muted-foreground w-full min-w-0 rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none transition-shadow focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-red-600';

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input
    className={cn(style, 'h-9', className)}
    {...props}
  />
);

export const Textarea = ({
  className,
  ...props
}: ComponentProps<'textarea'>) => (
  <textarea
    className={cn(style, 'min-h-24 py-2', className)}
    {...props}
  />
);

type FieldProps = ComponentProps<'input'> & { label: string; error?: string };

/** Input with a label and a validation message; passwords get a show/hide button. */
export const Field = ({ label, error, type, ...props }: FieldProps) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className='grid gap-2'>
      <label
        htmlFor={id}
        className='text-sm font-medium'
      >
        {label}
      </label>
      <div className='relative'>
        <Input
          id={id}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={isPassword ? 'pr-10' : undefined}
          {...props}
        />
        {isPassword && (
          <button
            type='button'
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}
            className='absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center'
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className='text-sm text-red-600'
        >
          {error}
        </p>
      )}
    </div>
  );
};
