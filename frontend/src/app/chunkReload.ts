/**
 * Recovery for lazy chunks that disappeared after a deploy.
 *
 * Cloudflare Pages serves index.html (HTTP 200, text/html) for any asset that no
 * longer exists, so a tab opened before a deploy fails to import its next lazy
 * route. Vite reports that as `vite:preloadError`. A reload only helps when the
 * server now has a different build, so we first fetch `/` and compare its entry
 * script with ours. Same build, or no answer (offline), keeps the existing
 * behaviour: the route error boundary with a manual retry, no automatic reload.
 * For a new build we reload once; a second failure inside RELOAD_WINDOW_MS means
 * reloading does not help, so we stop and show a notice with a reload button.
 */
import {getLocale} from '../i18n';

export const CHUNK_RELOAD_KEY = 'trustlaunch:chunk-reload-at';
export const RELOAD_WINDOW_MS = 10_000;
export const CHUNK_NOTICE_ID = 'tl-chunk-reload-notice';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export type ChunkRecovery = 'reload' | 'notice';

/**
 * Decide what to do with a failed chunk load and record an automatic reload.
 * Without usable storage the loop cannot be bounded, so the answer is 'notice'.
 */
export function decideChunkRecovery(storage: StorageLike | undefined, now: number): ChunkRecovery {
  if (!storage) return 'notice';
  try {
    const previous = Number(storage.getItem(CHUNK_RELOAD_KEY));
    // A timestamp from the future (clock moved back) also counts as recent.
    if (Number.isFinite(previous) && previous > 0 && now - previous < RELOAD_WINDOW_MS) return 'notice';
    storage.setItem(CHUNK_RELOAD_KEY, String(now));
    return 'reload';
  } catch {
    return 'notice';
  }
}

/** Kept here, not in the dictionaries: the file that failed to load can be a dictionary. */
const NOTICE = {
  vi: {text: 'Trang vừa được cập nhật phiên bản mới nên một phần nội dung không tải được. Tải lại trang để dùng phiên bản mới nhất.', reload: 'Tải lại trang'},
  en: {text: "The website was just updated, so part of this page couldn't load. Reload the page to use the latest version.", reload: 'Reload the page'},
};

/** Plain DOM, inline styles: it must work when React or a CSS chunk failed to load. */
export function showChunkNotice(doc: Document, reload: () => void): HTMLElement {
  const existing = doc.getElementById(CHUNK_NOTICE_ID);
  if (existing) return existing;
  const box = doc.createElement('div');
  box.id = CHUNK_NOTICE_ID;
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;'
    + 'max-width:min(560px,calc(100vw - 32px));box-sizing:border-box;padding:16px;border-radius:12px;'
    + 'background:#0f172a;color:#f8fafc;font:15px/1.5 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)';
  const text = doc.createElement('p');
  text.style.margin = '0 0 12px';
  text.textContent = NOTICE[getLocale()].text;
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = NOTICE[getLocale()].reload;
  button.style.cssText = 'min-height:44px;padding:8px 16px;border:0;border-radius:8px;background:#f8fafc;color:#0f172a;font:inherit;font-weight:600;cursor:pointer';
  button.addEventListener('click', () => reload());
  box.append(text, button);
  doc.body.append(box);
  return box;
}

function sessionStore(win: Window): StorageLike | undefined {
  try { return win.sessionStorage; } catch { return undefined; }
}

/** The entry module script of an HTML document (Vite emits exactly one). */
export function entryScript(doc: Pick<Document, 'querySelector'>): string | undefined {
  return doc.querySelector('script[type="module"][src]')?.getAttribute('src') ?? undefined;
}

/**
 * True only when `/` answers with HTML whose entry script differs from the running
 * one, i.e. a new deploy. Any network error, non-OK status or parse problem is false.
 */
export async function newBuildDeployed(win: Window, fetcher: typeof fetch = (...args) => win.fetch(...args)): Promise<boolean> {
  const current = entryScript(win.document);
  if (!current) return false;
  try {
    const response = await fetcher(new URL('/', win.location.href).href,
      {cache: 'no-store', credentials: 'same-origin', headers: {Accept: 'text/html'}});
    if (!response.ok) return false;
    const Parser = (win as Window & typeof globalThis).DOMParser;
    const fresh = entryScript(new Parser().parseFromString(await response.text(), 'text/html'));
    return Boolean(fresh) && fresh !== current;
  } catch {
    return false;
  }
}

/** Install once from the entry module, before the app renders. */
export function installChunkReloadRecovery(win: Window = window, now: () => number = Date.now,
  fetcher?: typeof fetch): () => void {
  let state: 'idle' | 'checking' | 'reloading' = 'idle';
  let installed = true;
  const listener = (event: Event) => {
    // A reload is already under way: silence the remaining failures.
    if (state === 'reloading') { event.preventDefault(); return; }
    // Several chunks can fail together; one check covers all of them. The error
    // itself still reaches the route error boundary, so the page is never blank.
    if (state === 'checking') return;
    state = 'checking';
    void newBuildDeployed(win, fetcher).then(deployed => {
      if (!installed) return;
      if (!deployed) { state = 'idle'; return; }
      if (decideChunkRecovery(sessionStore(win), now()) === 'reload') {
        state = 'reloading';
        win.location.reload();
        return;
      }
      state = 'idle';
      showChunkNotice(win.document, () => win.location.reload());
    });
  };
  win.addEventListener('vite:preloadError', listener);
  return () => { installed = false; win.removeEventListener('vite:preloadError', listener); };
}
