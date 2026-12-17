// @vitest-environment happy-dom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {CHUNK_NOTICE_ID, CHUNK_RELOAD_KEY, RELOAD_WINDOW_MS, decideChunkRecovery, installChunkReloadRecovery} from './chunkReload';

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

describe('installChunkReloadRecovery', () => {
  let uninstall: (() => void) | undefined;
  afterEach(() => { uninstall?.(); document.getElementById(CHUNK_NOTICE_ID)?.remove(); sessionStorage.clear(); vi.restoreAllMocks(); });

  function fakeWindow() {
    const reload = vi.fn();
    const win = {addEventListener: window.addEventListener.bind(window), removeEventListener: window.removeEventListener.bind(window),
      sessionStorage, document, location: {reload}} as unknown as Window;
    return {win, reload};
  }
  const fire = () => { const e = new Event('vite:preloadError', {cancelable: true}); window.dispatchEvent(e); return e; };

  it('reloads once, then shows a Vietnamese notice instead of looping', () => {
    const {win, reload} = fakeWindow();
    let t = 5_000_000;
    uninstall = installChunkReloadRecovery(win, () => t);
    const first = fire();
    expect(first.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    uninstall();

    // Simulate the page after reload: same session, 3 s later, chunk still missing.
    t += 3_000;
    uninstall = installChunkReloadRecovery(win, () => t);
    const second = fire();
    expect(second.defaultPrevented).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    const notice = document.getElementById(CHUNK_NOTICE_ID)!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toContain('Tải lại trang');
    fire();
    expect(document.querySelectorAll(`#${CHUNK_NOTICE_ID}`)).toHaveLength(1);
    notice.querySelector('button')!.click();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('handles several failing chunks on one page with a single reload', () => {
    const {win, reload} = fakeWindow();
    uninstall = installChunkReloadRecovery(win, () => 9_000_000);
    fire(); const again = fire();
    expect(again.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(document.getElementById(CHUNK_NOTICE_ID)).toBeNull();
  });
});
