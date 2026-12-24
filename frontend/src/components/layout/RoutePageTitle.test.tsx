// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';
import {afterEach, expect, it, vi} from 'vitest';
import {RoutePageTitle} from './RoutePageTitle';

afterEach(() => {vi.unstubAllEnvs(); document.head.innerHTML = '';});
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

it('gives the main public pages their own title and description, and names a particular view by its heading', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
  document.head.innerHTML = '<meta name="description" content="">';
  const description = () => document.querySelector('meta[name="description"]')!.getAttribute('content');
  const host = document.body.appendChild(document.createElement('div')), root = createRoot(host);
  const router = createBrowserRouter([{path: '*', element: <><RoutePageTitle/><main className="workspace"><h1>Merkle Tree Lab</h1></main></>}]);
  try {
    await act(async () => root.render(<RouterProvider router={router}/>)); await act(async () => {await router.navigate('/lab');});
    expect(document.title).toBe('Phòng thí nghiệm blockchain | TrustLaunch'); expect(description()).toContain('cây Merkle');
    await act(async () => {await router.navigate('/lab?tool=merkle');}); expect(document.title).toBe('Merkle Tree Lab | TrustLaunch');
    await act(async () => {await router.navigate('/research/openai');}); expect(document.title).toBe('Merkle Tree Lab | TrustLaunch'); expect(description()).toContain('Thử gọi vốn');
    await act(async () => {await router.navigate('/');}); expect(document.title).toMatch(/^TrustLaunch — /);
  } finally {await act(async () => root.unmount()); router.dispose(); host.remove(); window.history.replaceState(null, '', '/');}
});
