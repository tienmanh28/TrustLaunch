import {useSyncExternalStore} from 'react';

export type Theme = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'trustlaunch-theme';
export const resolveTheme = (saved: unknown, systemDark = false): Theme =>
  saved === 'light' || saved === 'dark' ? saved : systemDark ? 'dark' : 'light';

function readPreference(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch { return null; }
}
function systemQuery(): MediaQueryList | null {
  try { return window.matchMedia('(prefers-color-scheme: dark)'); } catch { return null; }
}

// Only the toggle subscribes. The app/provider tree never rerenders or remounts for a theme change.
let preference = readPreference();
const listeners = new Set<() => void>();
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach(listener => listener());
}
export function getTheme(): Theme {
  return resolveTheme(document.documentElement.dataset.theme, systemQuery()?.matches);
}
export function setTheme(theme: Theme) {
  preference = theme; // Keep this session's choice even when browser storage is blocked.
  try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* Session preference still works. */ }
  apply(theme);
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const query = systemQuery();
  const onSystemChange = () => { if (!preference) apply(resolveTheme(null, query?.matches)); };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    preference = readPreference();
    apply(resolveTheme(preference, query?.matches));
  };
  query?.addEventListener('change', onSystemChange);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    query?.removeEventListener('change', onSystemChange);
    window.removeEventListener('storage', onStorage);
  };
}
export const useTheme = () => useSyncExternalStore(subscribe, getTheme, () => 'light' as const);
