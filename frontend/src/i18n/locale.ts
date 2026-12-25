/** Which language the page speaks, and where that choice comes from. */
export type Locale = 'vi' | 'en';
export const LOCALES: readonly Locale[] = ['vi', 'en'];
const SAVED = 'trustlaunch.language';

const known = (value: string | null | undefined): Locale | undefined => LOCALES.find(locale => locale === value?.toLowerCase());
/** Storage can be blocked by the browser; the language then lasts as long as the page. */
const read = (storage: () => Storage) => {try {return known(storage().getItem(SAVED));} catch {return undefined;}};
const write = (storage: () => Storage, locale: Locale) => {try {storage().setItem(SAVED, locale);} catch {/* see above */}};

/** ?lang= on the URL, then the saved choice, then the browser: Vietnamese browsers get Vietnamese, all others English. */
export function detectLocale(): Locale {
  const asked = known(new URLSearchParams(window.location.search).get('lang'));
  // A link in one language holds for its whole tab, but does not overwrite what the visitor chose earlier.
  if (asked) write(() => window.sessionStorage, asked);
  return asked ?? read(() => window.sessionStorage) ?? read(() => window.localStorage)
    ?? (navigator.language?.toLowerCase().split('-')[0] === 'vi' ? 'vi' : 'en');
}
/** Remembers a choice made with the language button, and keeps ?lang= on the URL from contradicting it after a reload. */
export function saveLocale(locale: Locale): void {
  write(() => window.localStorage, locale); write(() => window.sessionStorage, locale);
  const url = new URL(window.location.href);
  if (!url.searchParams.has('lang')) return;
  url.searchParams.set('lang', locale);
  window.history.replaceState(window.history.state, '', url);
}
