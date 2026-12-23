// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RouteScrollReset } from './RouteScrollReset';

it('resets different paths immediately, preserves anchors and query changes, and restores history settings', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  window.history.replaceState(null, '', '/explore');
  window.history.scrollRestoration = 'auto';
  document.documentElement.style.scrollBehavior = 'smooth';
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const router = createBrowserRouter([
    { element: <><RouteScrollReset /><Outlet /></>, children: [{ path: '*', element: <div>Page</div> }] },
  ]);
  try {
    await act(async () => root.render(<RouterProvider router={router} />));
    expect(window.history.scrollRestoration).toBe('manual');
    scroll.mockClear();
    for (const path of ['/sepolia/reviewer', '/create', '/projects/1', '/projects/2', '/explore']) {
      await act(async () => { await router.navigate(path); });
      expect(scroll).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: 'instant' });
    }
    expect(scroll).toHaveBeenCalledTimes(5);
    scroll.mockClear();
    for (const path of ['/explore?filter=active', '/explore#section', '/#how-it-works']) {
      await act(async () => { await router.navigate(path); });
    }
    expect(scroll).not.toHaveBeenCalled();
    expect(document.documentElement.style.scrollBehavior).toBe('smooth');
  } finally {
    await act(async () => root.unmount());
    router.dispose();
    host.remove();
    scroll.mockRestore();
    document.documentElement.style.scrollBehavior = '';
    window.history.replaceState(null, '', '/');
  }
  expect(window.history.scrollRestoration).toBe('auto');
});

it('scrolls to a hash destination that mounts after navigation', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  window.history.replaceState(null, '', '/sepolia/reviewer');
  const scrollTop = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const router = createBrowserRouter([{path: '*', element: <><RouteScrollReset/><div>Lazy destination</div></>}]);
  const target = document.createElement('section'); target.id = 'review';
  const scrollAnchor = vi.fn(); target.scrollIntoView = scrollAnchor;
  try {
    await act(async () => root.render(<RouterProvider router={router}/>));
    scrollTop.mockClear();
    await act(async () => {await router.navigate('/sepolia/projects/id#review');});
    expect(scrollTop).not.toHaveBeenCalled();
    document.body.append(target);
    await vi.waitFor(() => expect(scrollAnchor).toHaveBeenCalledWith({block: 'start', behavior: 'instant'}));
    scrollAnchor.mockClear();
    window.dispatchEvent(new Event('wheel'));
    target.append(document.createElement('p'));
    await new Promise(resolve => setTimeout(resolve, 40));
    expect(scrollAnchor).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount()); router.dispose(); host.remove(); target.remove(); scrollTop.mockRestore();
    window.history.replaceState(null, '', '/');
  }
});

it('keeps restoring a reload through clamping but yields to an outside scroll', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  window.history.replaceState({key: 'default', idx: 0}, '', '/');
  sessionStorage.setItem('trustlaunch:reading:v1', JSON.stringify({default: {x: 0, y: 1700, details: []}}));
  let y = 0, height = 1200;
  const scrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
  Object.defineProperty(window, 'scrollY', {configurable: true, get: () => y});
  Object.defineProperty(document.documentElement, 'scrollHeight', {configurable: true, get: () => height});
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(((options: ScrollToOptions) => {
    y = Math.min(options.top ?? 0, Math.max(0, height - window.innerHeight));
    window.dispatchEvent(new Event('scroll'));
  }) as typeof window.scrollTo);
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const router = createBrowserRouter([{path: '*', element: <><RouteScrollReset/><main>Home</main></>}]);
  const restores = () => scroll.mock.calls.filter(([o]) => (o as ScrollToOptions).top === 1700).length;
  try {
    await act(async () => root.render(<RouterProvider router={router}/>));
    // Page still too short: the restore clamps and keeps waiting for content.
    await vi.waitFor(() => expect(restores()).toBe(1));
    expect(y).toBe(Math.max(0, 1200 - window.innerHeight));
    // Scroll events arrive a frame late: the page has grown, the clamp is stale.
    height = 9000;
    window.dispatchEvent(new Event('scroll'));
    host.append(document.createElement('p'));
    await vi.waitFor(() => expect(restores()).toBe(2));
    expect(y).toBe(1700);
    // Something else scrolls the page (find-in-page, scrollIntoView, focus).
    y = 650; window.dispatchEvent(new Event('scroll'));
    host.append(document.createElement('p'));
    await new Promise(resolve => setTimeout(resolve, 40));
    expect(restores()).toBe(2);
    expect(y).toBe(650);
  } finally {
    await act(async () => root.unmount()); router.dispose(); host.remove(); scroll.mockRestore();
    if (scrollY) Object.defineProperty(window, 'scrollY', scrollY); else delete (window as {scrollY?: number}).scrollY;
    delete (document.documentElement as {scrollHeight?: number}).scrollHeight;
    sessionStorage.removeItem('trustlaunch:reading:v1');
    window.history.replaceState(null, '', '/');
  }
});

it('never applies the reading of another address to a directly loaded page', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  window.history.replaceState({key: 'default', idx: 0}, '', '/sepolia/projects/2');
  sessionStorage.setItem('trustlaunch:reading:v1', JSON.stringify({default: {path: '/sepolia/create', x: 0, y: 1700, details: [true]}}));
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const router = createBrowserRouter([{path: '*', element: <><RouteScrollReset/><main><details><summary>Khác</summary></details></main></>}]);
  try {
    await act(async () => root.render(<RouterProvider router={router}/>));
    await new Promise(resolve => setTimeout(resolve, 40));
    expect(host.querySelector('details')!.open).toBe(false);
    expect(scroll).not.toHaveBeenCalledWith(expect.objectContaining({top: 1700}));
  } finally {
    await act(async () => root.unmount()); router.dispose(); host.remove(); scroll.mockRestore();
    sessionStorage.removeItem('trustlaunch:reading:v1'); window.history.replaceState(null, '', '/');
  }
});
