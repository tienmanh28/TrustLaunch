/**
 * Recovery for lazy chunks that disappeared after a deploy.
 *
 * Cloudflare Pages serves index.html (HTTP 200, text/html) for any asset that no
 * longer exists, so a tab opened before a deploy fails to import its next lazy
 * route. Vite reports that as `vite:preloadError`. We reload once to pick up the
 * new index.html; a second failure inside RELOAD_WINDOW_MS means reloading does
 * not help, so we stop and show a notice with a manual reload button instead.
 */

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
  text.textContent = 'Trang vừa được cập nhật phiên bản mới nên một phần nội dung không tải được. '
    + 'Tải lại trang để dùng phiên bản mới nhất.';
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'Tải lại trang';
  button.style.cssText = 'min-height:44px;padding:8px 16px;border:0;border-radius:8px;background:#f8fafc;color:#0f172a;font:inherit;font-weight:600;cursor:pointer';
  button.addEventListener('click', () => reload());
  box.append(text, button);
  doc.body.append(box);
  return box;
}

function sessionStore(win: Window): StorageLike | undefined {
  try { return win.sessionStorage; } catch { return undefined; }
}

/** Install once from the entry module, before the app renders. */
export function installChunkReloadRecovery(win: Window = window, now: () => number = Date.now): () => void {
  let reloading = false;
  const listener = (event: Event) => {
    // Several chunks can fail together; one reload covers all of them.
    if (reloading) { event.preventDefault(); return; }
    if (decideChunkRecovery(sessionStore(win), now()) === 'reload') {
      reloading = true;
      event.preventDefault();
      win.location.reload();
      return;
    }
    // Let the error reach the route error boundary as well; the notice is on top.
    showChunkNotice(win.document, () => win.location.reload());
  };
  win.addEventListener('vite:preloadError', listener);
  return () => win.removeEventListener('vite:preloadError', listener);
}
