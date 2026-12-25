import {useSyncExternalStore} from 'react';
import {detectLocale, saveLocale, type Locale} from './locale';
import type {Bundles} from './bundles';

export type {Locale} from './locale';
export type BundleName = keyof Bundles;
type Loader<N extends BundleName> = Record<Locale, () => Promise<{default: Bundles[N]}>>;

/** Missing in scripts that run without Vite. */
const env = (import.meta as unknown as {env?: {MODE?: string; VITE_APP_PRESENTATION?: string}}).env;
/** The public website never asks for these, and its build leaves the files out. */
function fullLoader(): Loader<'full'> {
  // Written out in full so the build can replace it and drop the imports below.
  if (import.meta.env?.VITE_APP_PRESENTATION === 'owner-review') return {vi: async () => ({default: {} as Bundles['full']}), en: async () => ({default: {} as Bundles['full']})};
  return {vi: () => import('./messages/full/index.vi'), en: () => import('./messages/full/index.en')};
}
/** One chunk per bundle and language, so a visitor downloads only the language in use. */
const loaders: {[N in BundleName]: Loader<N>} = {
  core: {vi: () => import('./messages/core/index.vi'), en: () => import('./messages/core/index.en')},
  sepolia: {vi: () => import('./messages/sepolia/index.vi'), en: () => import('./messages/sepolia/index.en')},
  lab: {vi: () => import('./messages/lab/index.vi'), en: () => import('./messages/lab/index.en')},
  research: {vi: () => import('./messages/research/index.vi'), en: () => import('./messages/research/index.en')},
  full: fullLoader(),
};
const ALL = Object.keys(loaders) as BundleName[];
const loaded: Record<Locale, Partial<Bundles>> = {vi: {}, en: {}};
const wanted = new Set<BundleName>(['core']);
const listeners = new Set<() => void>();
let current: Locale = 'vi';
let request = 0;

const load = (locale: Locale, names: Iterable<BundleName>) => Promise.all([...names].map(async name => {
  if (!loaded[locale][name]) Object.assign(loaded[locale], {[name]: (await loaders[name][locale]()).default});
}));
const apply = (locale: Locale) => {
  current = locale;
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  listeners.forEach(listener => listener());
};

export const getLocale = (): Locale => current;
/** Subscribes a component. Text below it is read again when the language changes; state and typed text stay. */
export const useLocale = (): Locale => useSyncExternalStore(listener => {listeners.add(listener); return () => {listeners.delete(listener);};}, getLocale, getLocale);

/** The texts of one bundle in the current language. Call it while rendering, never once at import. */
export function messages<N extends BundleName>(name: N): Bundles[N] {
  const bundle = loaded[current][name];
  if (!bundle) throw new Error(`Texts "${name}" (${current}) are not loaded`);
  return bundle;
}
/** Loads the texts a lazy page needs, in whichever language is in use when they arrive. */
export async function loadBundles(...names: BundleName[]): Promise<void> {
  names.forEach(name => wanted.add(name));
  let locale: Locale;
  do {locale = current; await load(locale, names);} while (locale !== current);
}
/** Before the first render. */
export async function startLocale(): Promise<void> {
  const locale = detectLocale();
  await load(locale, wanted);
  apply(locale);
}
/** Switches the whole page once every text it already uses is there, so no half-translated screen is shown. */
export async function setLocale(locale: Locale): Promise<void> {
  const mine = ++request;
  let count: number;
  do {count = wanted.size; await load(locale, wanted);} while (count !== wanted.size);
  if (mine !== request) return;
  saveLocale(locale);
  apply(locale);
}
/** The other language at once: for tests and scripts, where every bundle is loaded already. */
export const applyLocaleForTest = apply;

// Command-line scripts, the local indexer and unit tests have no page that starts the language: they speak Vietnamese,
// as before. A website build knows its mode, so this whole branch is removed from it.
const mode = env?.MODE;
if (mode === undefined || mode === 'test') await Promise.all([load('vi', ALL), load('en', ALL)]);
