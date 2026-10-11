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
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {
    expect(document.documentElement.style.scrollBehavior).toBe('auto');
  });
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
      expect(scroll).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: 'auto' });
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
