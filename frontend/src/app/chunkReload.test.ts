// @vitest-environment happy-dom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {CHUNK_NOTICE_ID, CHUNK_RELOAD_KEY, RELOAD_WINDOW_MS, decideChunkRecovery, entryScript, installChunkReloadRecovery, newBuildDeployed} from './chunkReload';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data};
}

describe('decideChunkRecovery', () => {
  it('reloads on the first failure and records the time', () => {
    const s = memoryStorage();
    expect(decideChunkRecovery(s, 1_000_000)).toBe('reload');
    expect(s.data.get(CHUNK_RELOAD_KEY)).toBe('1000000');
  });

  it('does not reload again within the window (loop guard)', () => {
    const s = memoryStorage({[CHUNK_RELOAD_KEY]: '1000000'});
    expect(decideChunkRecovery(s, 1_000_000 + RELOAD_WINDOW_MS - 1)).toBe('notice');
    expect(s.data.get(CHUNK_RELOAD_KEY)).toBe('1000000');
  });

  it('reloads again once the window has passed (a later deploy)', () => {
    const s = memoryStorage({[CHUNK_RELOAD_KEY]: '1000000'});
    expect(decideChunkRecovery(s, 1_000_000 + RELOAD_WINDOW_MS)).toBe('reload');
    expect(s.data.get(CHUNK_RELOAD_KEY)).toBe(String(1_000_000 + RELOAD_WINDOW_MS));
  });

  it('treats a future timestamp as recent and ignores garbage', () => {
    expect(decideChunkRecovery(memoryStorage({[CHUNK_RELOAD_KEY]: '2000000'}), 1_000_000)).toBe('notice');
    expect(decideChunkRecovery(memoryStorage({[CHUNK_RELOAD_KEY]: 'abc'}), 1_000_000)).toBe('reload');
  });

  it('shows the notice when storage is missing or throws (loop cannot be bounded)', () => {
    expect(decideChunkRecovery(undefined, 1)).toBe('notice');
    const throwing = {getItem: () => { throw new Error('denied'); }, setItem: () => undefined};
    expect(decideChunkRecovery(throwing, 1)).toBe('notice');
  });
});

const OLD = '/assets/index-OLDBUILD.js', NEW = '/assets/index-NEWBUILD.js';
const html = (entry: string) => `<!doctype html><html><head><script src="/theme-init.js"></script><script type="module" crossorigin src="${entry}"></script></head><body><div id="root"></div></body></html>`;
// A detached document: its scripts never load, and the notice lands in its body.
function pageDocument(entry = OLD) {
  const doc = document.implementation.createHTMLDocument('page');
  doc.documentElement.innerHTML = html(entry).replace(/^<!doctype html><html>|<\/html>$/g, '');
  return doc;
}
function fakeWindow(server: () => Promise<Response>) {
  const reload = vi.fn();
  const doc = pageDocument();
  const fetcher = vi.fn(server) as unknown as typeof fetch;
  const win = {addEventListener: window.addEventListener.bind(window), removeEventListener: window.removeEventListener.bind(window),
    sessionStorage, document: doc, DOMParser: window.DOMParser, location: {href: 'https://trustlaunch.pages.dev/lab', reload}} as unknown as Window;
  return {win, reload, doc, fetcher: fetcher as unknown as ReturnType<typeof vi.fn> & typeof fetch};
}
const fire = () => { const e = new Event('vite:preloadError', {cancelable: true}); window.dispatchEvent(e); return e; };
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const newBuild = () => Promise.resolve(new Response(html(NEW), {status: 200, headers: {'Content-Type': 'text/html'}}));
const sameBuild = () => Promise.resolve(new Response(html(OLD), {status: 200, headers: {'Content-Type': 'text/html'}}));

describe('newBuildDeployed', () => {
  it('reads the module entry, not other scripts', () => {
    expect(entryScript(pageDocument())).toBe(OLD);
  });
  it('is true only when / names a different entry script', async () => {
    expect(await newBuildDeployed(fakeWindow(newBuild).win, newBuild as typeof fetch)).toBe(true);
    expect(await newBuildDeployed(fakeWindow(sameBuild).win, sameBuild as typeof fetch)).toBe(false);
  });
  it('fetches / fresh from the same origin', async () => {
    const {win, fetcher} = fakeWindow(newBuild);
    await newBuildDeployed(win, fetcher);
    expect(fetcher).toHaveBeenCalledWith('https://trustlaunch.pages.dev/', expect.objectContaining({cache: 'no-store', credentials: 'same-origin'}));
  });
  it('offline, error status or HTML without an entry is not a new build', async () => {
    const offline = () => Promise.reject(new TypeError('Failed to fetch'));
    const unavailable = () => Promise.resolve(new Response(html(NEW), {status: 503}));
    const noEntry = () => Promise.resolve(new Response('<html><body>maintenance</body></html>', {status: 200}));
    for (const server of [offline, unavailable, noEntry]) expect(await newBuildDeployed(fakeWindow(server).win, server as typeof fetch)).toBe(false);
  });
});

describe('installChunkReloadRecovery', () => {
  let uninstall: (() => void) | undefined;
  afterEach(() => { uninstall?.(); uninstall = undefined; sessionStorage.clear(); vi.restoreAllMocks(); });

  it('new build: reloads once, then shows a Vietnamese notice instead of looping', async () => {
    const {win, reload, doc, fetcher} = fakeWindow(newBuild);
    let t = 5_000_000;
    uninstall = installChunkReloadRecovery(win, () => t, fetcher);
    fire(); await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe('5000000');
    uninstall();

    // The page after reload: same session, 3 s later, chunk still missing.
    t += 3_000;
    uninstall = installChunkReloadRecovery(win, () => t, fetcher);
    const second = fire();
    expect(second.defaultPrevented).toBe(false); // the route error boundary still renders
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    const notice = doc.getElementById(CHUNK_NOTICE_ID)!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toContain('phiên bản mới');
    fire(); await settle();
    expect(doc.querySelectorAll(`#${CHUNK_NOTICE_ID}`)).toHaveLength(1);
    notice.querySelector('button')!.click();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('several failing chunks on one page: one check, one reload', async () => {
    const {win, reload, fetcher} = fakeWindow(newBuild);
    uninstall = installChunkReloadRecovery(win, () => 9_000_000, fetcher);
    fire(); fire(); await settle();
    const late = fire();
    expect(late.defaultPrevented).toBe(true);
    await settle();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('same build or offline: no automatic reload, no notice, nothing recorded', async () => {
    for (const server of [sameBuild, () => Promise.reject(new TypeError('Failed to fetch'))]) {
      const {win, reload, doc, fetcher} = fakeWindow(server);
      uninstall = installChunkReloadRecovery(win, () => 7_000_000, fetcher);
      const event = fire(); await settle();
      expect(event.defaultPrevented).toBe(false);
      expect(reload).not.toHaveBeenCalled();
      expect(doc.getElementById(CHUNK_NOTICE_ID)).toBeNull();
      expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
      // A later failure is checked again (e.g. the deploy finished meanwhile).
      fire(); await settle();
      expect(fetcher).toHaveBeenCalledTimes(2);
      uninstall(); uninstall = undefined;
    }
  });
});
