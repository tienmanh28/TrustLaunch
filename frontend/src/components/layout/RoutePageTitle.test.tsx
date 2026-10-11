// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {RoutePageTitle} from './RoutePageTitle';

it('updates the browser title after lazy headings, navigation, and heading changes', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const originalTitle = document.title;
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const router = createBrowserRouter([{path: '*', element: <><RoutePageTitle/><main className="workspace"/></>}]);
  try {
    await act(async () => root.render(<RouterProvider router={router}/>));
    expect(document.title).toBe('TrustLaunch');
    const heading = document.createElement('h1'); heading.textContent = 'OpenAI';
    host.querySelector('main')!.append(heading);
    await vi.waitFor(() => expect(document.title).toBe('OpenAI | TrustLaunch'));
    heading.textContent = 'Golden Gate';
    await vi.waitFor(() => expect(document.title).toBe('Golden Gate | TrustLaunch'));
    heading.remove();
    await act(async () => {await router.navigate('/404');});
    expect(document.title).toBe('TrustLaunch');
    heading.textContent = 'Không tìm thấy trang'; host.querySelector('main')!.append(heading);
    await vi.waitFor(() => expect(document.title).toBe('Không tìm thấy trang | TrustLaunch'));
  } finally {
    await act(async () => root.unmount()); router.dispose(); host.remove();
    document.title = originalTitle; window.history.replaceState(null, '', '/');
  }
});
