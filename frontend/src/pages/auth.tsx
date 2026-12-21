import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';

import loginBanner from '@/assets/login-banner.webp';
import signupBanner from '@/assets/signup-banner.webp';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

import type { Role } from '@/lib/types';

const TEXT = {
  login: {
    title: 'Welcome back',
    subtitle: 'Login to your BitBlog account',
    submit: 'Login',
    banner: loginBanner,
    question: "Don't have an account?",
    other: { to: '/signup', label: 'Sign up' },
  },
  register: {
    title: 'Create an account',
    subtitle: 'Enter your email below to create an account',
    submit: 'Sign up',
    banner: signupBanner,
    question: 'Already have an account?',
    other: { to: '/login', label: 'Login' },
  },
};

const AuthPage = ({ kind }: { kind: keyof typeof TEXT }) => {
  const text = TEXT[kind];
  const { user, loading, signIn } = useAuth();
  const { state } = useLocation();
  const [role, setRole] = useState<Role>('user');
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  if (loading) return null;
  if (user) {
    const home = user.role === 'admin' ? '/admin' : '/';
    return (
      <Navigate
        to={state?.from ?? home}
        replace
      />
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await signIn(kind, {
        email: String(form.get('email')),
        password: String(form.get('password')),
        ...(kind === 'register' && { role }),
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, 'Cannot reach the server, please try again'),
      );
    } finally {
      setPending(false);
    }
  };

  const hasFieldErrors = Object.keys(error?.fields ?? {}).length > 0;
  return (
    <main className='grid min-h-dvh place-items-center p-4 md:p-10'>
      <div className='w-full max-w-sm md:max-w-4xl'>
        <div className='bg-card grid overflow-hidden rounded-xl border shadow-sm md:grid-cols-2'>
          <form
            onSubmit={submit}
            noValidate
            className='grid content-center gap-6 p-6 md:p-10'
          >
            <div className='text-center'>
              <h1 className='text-2xl font-semibold'>{text.title}</h1>
              <p className='text-muted-foreground text-balance'>
                {text.subtitle}
              </p>
            </div>

            {kind === 'register' && (
              <fieldset>
                <legend className='mb-2 text-sm font-medium'>
                  Register as
                </legend>
                <div className='border-input grid grid-cols-2 rounded-md border p-0.5 shadow-xs'>
                  {(['user', 'admin'] as const).map((value) => (
                    <label
                      key={value}
                      className='text-muted-foreground has-checked:bg-accent has-focus-visible:ring-ring/50 cursor-pointer rounded-sm py-1.5 text-center text-sm font-medium capitalize has-focus-visible:ring-[3px]'
                    >
                      <input
                        type='radio'
                        name='role'
                        className='sr-only'
                        checked={role === value}
                        onChange={() => setRole(value)}
                      />
                      {value}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Field
              label='Email'
              name='email'
              type='email'
              autoComplete='email'
              placeholder='john@example.com'
              error={error?.fields.email}
            />
            <Field
              label='Password'
              name='password'
              type='password'
              autoComplete={
                kind === 'login' ? 'current-password' : 'new-password'
              }
              placeholder='Enter your password'
              error={error?.fields.password}
            />
            {error && !hasFieldErrors && (
              <p
                role='alert'
                className='text-sm text-red-600'
              >
                {error.message}
              </p>
            )}
            <Button
              type='submit'
              disabled={pending}
            >
              {text.submit}
            </Button>
            <p className='text-center text-sm'>
              {text.question}{' '}
              <Link
                to={text.other.to}
                state={state}
                className='underline underline-offset-4'
              >
                {text.other.label}
              </Link>
            </p>
          </form>
          <img
            src={text.banner}
            alt=''
            width={1000}
            height={1000}
            className='hidden h-full object-cover md:block'
          />
        </div>
        <p className='text-muted-foreground mt-6 text-center text-xs [&_a]:underline [&_a]:underline-offset-4'>
          By clicking continue, you agree to our{' '}
          <Link to='/terms'>Terms of Service</Link> and{' '}
          <Link to='/privacy'>Privacy Policy</Link>.
        </p>
      </div>
    </main>
  );
};

export const Login = () => (
  <AuthPage
    key='login'
    kind='login'
  />
);
export const Signup = () => (
  <AuthPage
    key='register'
    kind='register'
  />
);
