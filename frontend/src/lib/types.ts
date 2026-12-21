export type Role = 'admin' | 'user';

export interface User {
  _id: string;
  username: string;
  email: string;
  role: Role;
  firstName?: string;
  lastName?: string;
  socialLinks?: Partial<Record<SocialLink, string>>;
  createdAt: string;
}

export const SOCIAL_LINKS = [
  'website',
  'facebook',
  'instagram',
  'linkedin',
  'x',
  'youtube',
] as const;
export type SocialLink = (typeof SOCIAL_LINKS)[number];

/** The public part of a user, without the email. */
export type Author = Pick<
  User,
  '_id' | 'username' | 'firstName' | 'lastName' | 'socialLinks'
>;

export type BlogStatus = 'draft' | 'published';

export interface Blog {
  _id: string;
  title: string;
  slug: string;
  content: string;
  banner: { url: string; width: number; height: number };
  author: Author | null;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  status: BlogStatus;
  publishedAt: string;
  updatedAt: string;
}

export interface Comment {
  _id: string;
  content: string;
  likesCount: number;
  /** null when the account was deleted */
  user: Author | null;
  blog: Pick<Blog, '_id' | 'title' | 'slug' | 'banner'> | null;
  createdAt: string;
}

export type Page<K extends string, T> = {
  limit: number;
  offset: number;
  total: number;
} & Record<K, T[]>;
