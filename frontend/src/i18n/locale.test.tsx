// @vitest-environment happy-dom
import {act, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ToastProvider} from '../components/feedback/ToastContext';
import {applyLocaleForTest, getLocale, setLocale, startLocale, useLocale} from './index';
import {LanguageToggle} from './LanguageToggle';
import {detectLocale} from './locale';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
const KEY = 'trustlaunch.language';
const browserSpeaks = (language: string) => vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
const visit = (path: string) => window.history.replaceState(null, '', path);
beforeEach(() => {localStorage.clear(); sessionStorage.clear(); visit('/'); browserSpeaks('en-US');});
afterEach(() => {vi.restoreAllMocks(); applyLocaleForTest('vi'); visit('/');});

describe('which language a visitor gets', () => {
  it.each([['vi', 'vi'], ['vi-VN', 'vi'], ['en-GB', 'en'], ['fr-FR', 'en'], ['vie', 'en'], ['', 'en']])('browser %j gets %s', (language, expected) => {
    browserSpeaks(language); expect(detectLocale()).toBe(expected);
  });
  it('a saved choice wins over the browser, and the URL wins over both', () => {
    localStorage.setItem(KEY, 'vi'); expect(detectLocale()).toBe('vi');
    visit('/?lang=en'); expect(detectLocale()).toBe('en');
  });
  it('a link in one language keeps it on the next pages of that tab without replacing the saved choice', () => {
    localStorage.setItem(KEY, 'vi'); visit('/?lang=en'); detectLocale();
    visit('/lab'); expect(detectLocale()).toBe('en'); expect(localStorage.getItem(KEY)).toBe('vi');
  });
  it.each(['/?lang=fr', '/?lang=', '/?lang=%3Cscript%3E'])('ignores an unknown language in %s', path => {visit(path); expect(detectLocale()).toBe('en'); browserSpeaks('vi'); expect(detectLocale()).toBe('vi');});
  it('ignores a broken saved value', () => {localStorage.setItem(KEY, '{"x":1}'); expect(detectLocale()).toBe('en');});
  it('still answers when the browser blocks storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {throw new Error('blocked');});
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {throw new Error('blocked');});
    visit('/?lang=vi'); expect(detectLocale()).toBe('vi');
  });
  it('sets the language of the document, for screen readers', async () => {
    visit('/?lang=en'); await startLocale(); expect(document.documentElement.lang).toBe('en');
    await setLocale('vi'); expect(document.documentElement.lang).toBe('vi');
  });
});

describe('the language button', () => {
  let root: Root;
  beforeEach(() => {document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
  afterEach(async () => {await act(async () => root.unmount());});
  function Page() {
    useLocale(); const [step, setStep] = useState(1);
    return <ToastProvider><LanguageToggle/><input aria-label="x"/><button id="next" onClick={() => setStep(step + 1)}>{step}</button></ToastProvider>;
  }
  const toggle = () => document.querySelector<HTMLButtonElement>('.language-toggle')!;

  it('names the other language in that language', async () => {
    await act(async () => root.render(<Page/>));
    expect(toggle().getAttribute('aria-label')).toBe('English'); expect(toggle().lang).toBe('en');
    await act(async () => toggle().click());
    expect(toggle().getAttribute('aria-label')).toBe('Tiếng Việt'); expect(toggle().lang).toBe('vi');
  });
  it('keeps the page, the step, the typed text, the focus and the rest of the URL', async () => {
    visit('/dung-thu/chu-du-an?du-an=0x12&lang=vi#top');
    await act(async () => root.render(<Page/>));
    await act(async () => document.querySelector<HTMLButtonElement>('#next')!.click());
    const input = document.querySelector('input')!; input.value = '1.000,5'; toggle().focus();
    await act(async () => toggle().click());
    expect(getLocale()).toBe('en');
    expect(document.querySelector('input')).toBe(input); expect(input.value).toBe('1.000,5');
    expect(document.querySelector('#next')!.textContent).toBe('2'); expect(document.activeElement).toBe(toggle());
    expect(`${location.pathname}${location.search}${location.hash}`).toBe('/dung-thu/chu-du-an?du-an=0x12&lang=en#top');
  });
  it('remembers the choice for the next visit', async () => {
    await act(async () => root.render(<Page/>)); await act(async () => toggle().click());
    sessionStorage.clear(); browserSpeaks('vi-VN'); expect(detectLocale()).toBe('en');
  });
  it('the last of two quick clicks wins', async () => {
    await Promise.all([setLocale('en'), setLocale('vi')]); expect(getLocale()).toBe('vi');
  });
});
