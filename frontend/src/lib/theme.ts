import { useSyncExternalStore } from 'react';

const root = document.documentElement;
const listeners = new Set<() => void>();

const setDark = (dark: boolean) => {
  root.classList.toggle('dark', dark);
  listeners.forEach((listener) => listener());
};

/** Use the saved theme, or the system setting on a first visit. */
export const initTheme = () => {
  const saved = localStorage.getItem('theme');
  setDark(
    saved
      ? saved === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
};

export const toggleTheme = () => {
  const dark = !root.classList.contains('dark');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
  setDark(dark);
};

export const useIsDark = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => root.classList.contains('dark'),
  );
