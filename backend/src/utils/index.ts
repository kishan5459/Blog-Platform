import { randomBytes } from 'node:crypto';

const randomId = (bytes: number) => randomBytes(bytes).toString('hex');

/** A random username, e.g. user-3f9a1c0b7d */
export const genUsername = (): string => `user-${randomId(5)}`;

/** A URL-safe unique slug from a title, e.g. my-title-3f9a1c */
export const genSlug = (title: string): string => {
  const base = title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // é becomes e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');

  return `${base || 'post'}-${randomId(3)}`;
};
