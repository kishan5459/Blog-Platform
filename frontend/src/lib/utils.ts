import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import type { Author } from '@/lib/types';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const nameOf = (user: Author) =>
  [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username;

/** Plain text of some HTML, with a space between blocks. */
export const excerpt = (html: string, length = 200) => {
  const spaced = html.replace(/</g, ' <');
  const text = new DOMParser().parseFromString(spaced, 'text/html').body
    .textContent;
  return text.replace(/\s+/g, ' ').trim().slice(0, length);
};

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];
const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

/** "4 months ago" */
export const timeAgo = (date: string, now = Date.now()) => {
  const seconds = (now - new Date(date).getTime()) / 1000;
  for (const [unit, size] of UNITS) {
    if (seconds >= size) {
      return formatter.format(-Math.floor(seconds / size), unit);
    }
  }
  return 'just now';
};

export const readingTime = (html: string) =>
  Math.max(1, Math.round(excerpt(html, Infinity).split(' ').length / 200));
