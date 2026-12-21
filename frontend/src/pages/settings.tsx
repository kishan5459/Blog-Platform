import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation } from '@/lib/queries';
import { SOCIAL_LINKS } from '@/lib/types';

const LABELS: Record<(typeof SOCIAL_LINKS)[number], string> = {
  website: 'Website',
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  x: 'X',
  youtube: 'YouTube',
};

export const Settings = () => {
  const { user, reload, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  const save = useApiMutation(async (data: Record<string, unknown>) => {
    await api.put('/users/current', data);
    await reload();
  }, 'Changes saved');
  const remove = useApiMutation(async () => {
    await api.delete('/users/current');
    navigate('/'); // first, or the route guard would send us to the login page
    await signOut();
  }, 'Account deleted');

  if (!user) return null;
  const errors = save.error instanceof ApiError ? save.error.fields : {};

  const submitProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };
  const submitPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!data.password || !data.current_password) {
      toast.error('Fill in both passwords');
      return;
    }
    save.mutate(data, { onSuccess: () => form.reset() });
  };

  const card = 'grid gap-5 rounded-xl border p-6 shadow-sm';
  return (
    <section className='section container grid max-w-3xl! gap-6'>
      <h1 className='text-2xl font-semibold'>Settings</h1>

      <form
        onSubmit={submitProfile}
        noValidate
        className={card}
      >
        <h2 className='text-lg font-medium'>Profile</h2>
        <div className='grid gap-5 sm:grid-cols-2'>
          <Field
            label='First name'
            name='first_name'
            defaultValue={user.firstName}
            error={errors.first_name}
          />
          <Field
            label='Last name'
            name='last_name'
            defaultValue={user.lastName}
            error={errors.last_name}
          />
          <Field
            label='Username'
            name='username'
            defaultValue={user.username}
            error={errors.username}
          />
          <Field
            label='Email'
            name='email'
            type='email'
            defaultValue={user.email}
            error={errors.email}
          />
          {SOCIAL_LINKS.map((link) => (
            <Field
              key={link}
              label={LABELS[link]}
              name={link}
              type='url'
              placeholder='https://'
              defaultValue={user.socialLinks?.[link]}
              error={errors[link]}
            />
          ))}
        </div>
        <Button
          type='submit'
          className='justify-self-end'
          disabled={save.isPending}
        >
          Save changes
        </Button>
      </form>

      <form
        onSubmit={submitPassword}
        noValidate
        className={card}
      >
        <h2 className='text-lg font-medium'>Password</h2>
        <div className='grid gap-5 sm:grid-cols-2'>
          <Field
            label='Current password'
            name='current_password'
            type='password'
            autoComplete='current-password'
            error={errors.current_password}
          />
          <Field
            label='New password'
            name='password'
            type='password'
            autoComplete='new-password'
            error={errors.password}
          />
        </div>
        <Button
          type='submit'
          className='justify-self-end'
          disabled={save.isPending}
        >
          Change password
        </Button>
      </form>

      <div className={card}>
        <h2 className='text-lg font-medium'>Delete account</h2>
        <p className='text-muted-foreground text-sm'>
          Your account and posts are removed permanently. Your comments stay,
          without your name.
        </p>
        <Button
          variant='outline'
          className='justify-self-end'
          onClick={() => setConfirming(true)}
        >
          Delete account
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title='Delete your account?'
        description='This action is permanent and cannot be undone.'
        onConfirm={() => remove.mutate()}
      />
    </section>
  );
};
