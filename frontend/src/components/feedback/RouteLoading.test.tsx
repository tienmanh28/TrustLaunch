// @vitest-environment happy-dom
import {act, lazy, Suspense, type ComponentType} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {ROUTE_LOAD_TIMEOUT_MS, RouteLoading} from './RouteLoading';

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  vi.useFakeTimers();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  vi.useRealTimers(); vi.restoreAllMocks();
});
const alertBox = () => host.querySelector('[role="alert"]');
const advance = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });

it('waits 10 s before calling a route load slow', () => {
  expect(ROUTE_LOAD_TIMEOUT_MS).toBe(10_000);
});

it('shows the loading status, then after the timeout a Vietnamese notice with a reload button', async () => {
  const reload = vi.fn();
  await act(async () => root.render(<RouteLoading reload={reload}/>));
  expect(host.querySelector('[role="status"]')?.textContent).toBe('Đang tải chức năng…');
  await advance(ROUTE_LOAD_TIMEOUT_MS - 1);
  expect(alertBox()).toBeNull();
  await advance(1);
  expect(host.querySelector('[role="status"]')).toBeNull();
  expect(alertBox()?.textContent).toContain('tải lâu hơn bình thường');
  const button = alertBox()!.querySelector('button')!;
  expect(button.textContent).toBe('Tải lại');
  expect(reload).not.toHaveBeenCalled();
  await act(async () => button.click());
  expect(reload).toHaveBeenCalledTimes(1);
});

it('the default reload action reloads the page', async () => {
  const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
  await act(async () => root.render(<RouteLoading timeoutMs={5}/>));
  await advance(5);
  await act(async () => alertBox()!.querySelector('button')!.click());
  expect(reload).toHaveBeenCalledTimes(1);
});

it('a lazy route whose chunk never arrives ends in the notice, not an endless spinner', async () => {
  const Stalled = lazy(() => new Promise<{default: ComponentType}>(() => {}));
  await act(async () => root.render(<Suspense fallback={<RouteLoading/>}><Stalled/></Suspense>));
  expect(host.textContent).toBe('Đang tải chức năng…');
  await advance(ROUTE_LOAD_TIMEOUT_MS);
  expect(alertBox()?.querySelector('button')?.textContent).toBe('Tải lại');
});

it('a chunk that arrives after the notice still replaces it with the route', async () => {
  let resolve!: (m: {default: ComponentType}) => void;
  const Late = lazy(() => new Promise<{default: ComponentType}>(r => { resolve = r; }));
  await act(async () => root.render(<Suspense fallback={<RouteLoading/>}><Late/></Suspense>));
  await advance(ROUTE_LOAD_TIMEOUT_MS);
  expect(alertBox()).not.toBeNull();
  await act(async () => resolve({default: () => <h1>Khám phá dự án</h1>}));
  expect(alertBox()).toBeNull();
  expect(host.querySelector('h1')?.textContent).toBe('Khám phá dự án');
});

it('a route that loads in time never shows the notice, and its timer is cleared', async () => {
  let resolve!: (m: {default: ComponentType}) => void;
  const Quick = lazy(() => new Promise<{default: ComponentType}>(r => { resolve = r; }));
  await act(async () => root.render(<Suspense fallback={<RouteLoading/>}><Quick/></Suspense>));
  await advance(500);
  await act(async () => resolve({default: () => <h1>Xong</h1>}));
  expect(vi.getTimerCount()).toBe(0);
  await advance(ROUTE_LOAD_TIMEOUT_MS * 2);
  expect(alertBox()).toBeNull();
  expect(host.querySelector('h1')?.textContent).toBe('Xong');
});
