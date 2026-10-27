// @vitest-environment happy-dom
import React, {act, lazy, Suspense, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {createMemoryRouter, Outlet, RouterProvider} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {AppErrorBoundary, RouteErrorRecovery} from './Recovery';
import {WalletProvider, useWallet} from '../../features/wallet/WalletContext';
import {ProjectProvider} from '../../features/projects/ProjectContext';

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); localStorage.clear();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); localStorage.clear();});
const Throw = () => {throw new Error('Technical payload must not be rendered');};
const expectedLinks = ['/', '/research', '/sepolia/projects'];
const checkUI = () => {
  expect(host.querySelector('h1')?.textContent).toBe('Không thể mở nội dung này');
  expect(host.textContent).not.toContain('Technical payload');
  expect(host.textContent).not.toContain('Unexpected Application Error');
  expect(host.textContent).toContain('Thay đổi chưa lưu trong bộ nhớ có thể mất');
  expect([...host.querySelectorAll('nav a')].map(a => a.getAttribute('href'))).toEqual(expectedLinks);
};
it('app fallback survives a provider descendant error without router or provider hooks', async () => {
  localStorage.setItem('trustlaunch_projects', '{invalid raw');
  const before = localStorage.getItem('trustlaunch_projects'), reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
  await act(async () => root.render(<AppErrorBoundary><Throw/></AppErrorBoundary>)); checkUI();
  expect(reload).not.toHaveBeenCalled();
  await act(async () => host.querySelector('button')!.click()); expect(reload).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('trustlaunch_projects')).toBe(before);
});
it('root route errors show Vietnamese recovery and navigate to a fixed healthy destination', async () => {
  const router = createMemoryRouter([{path: '/', element: <Throw/>, errorElement: <RouteErrorRecovery/>},
    {path: '/research', element: <h1>Nghiên cứu</h1>}]);
  await act(async () => root.render(<RouterProvider router={router}/>)); checkUI();
  await act(async () => host.querySelector<HTMLAnchorElement>('a[href="/research"]')!.click());
  expect(host.querySelector('h1')?.textContent).toBe('Nghiên cứu');
});
it('lazy rejection stays scoped, never retries automatically, and keeps provider memory across navigation', async () => {
  const load = vi.fn(() => Promise.reject(new Error('Technical payload must not be rendered')));
  const Broken = lazy(load); let wallet: ReturnType<typeof useWallet>; let mounts = 0;
  function Layout() {wallet = useWallet(); useEffect(() => {mounts++;}, []); return <><header>Shell</header><Outlet/></>;}
  const router = createMemoryRouter([{path: '/', element: <Layout/>, errorElement: <RouteErrorRecovery/>, children: [
    {index: true, element: <Suspense fallback="Loading"><Broken/></Suspense>, errorElement: <RouteErrorRecovery/>},
    {path: 'research', element: <h1>Nghiên cứu</h1>, errorElement: <RouteErrorRecovery/>},
  ]}]);
  const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
  await act(async () => root.render(<WalletProvider><ProjectProvider><RouterProvider router={router}/></ProjectProvider></WalletProvider>));
  checkUI(); expect(host.querySelector('header')?.textContent).toBe('Shell');
  await act(async () => wallet!.claimFaucetUSDC()); expect(wallet!.wallet.balanceUSDC).toBe(6000);
  expect(load).toHaveBeenCalledTimes(1); expect(reload).not.toHaveBeenCalled();
  await act(async () => host.querySelector<HTMLAnchorElement>('a[href="/research"]')!.click());
  expect(host.querySelector('h1')?.textContent).toBe('Nghiên cứu'); expect(wallet!.wallet.balanceUSDC).toBe(6000); expect(mounts).toBe(1);
  await act(async () => router.navigate(-1)); checkUI(); expect(load).toHaveBeenCalledTimes(1);
  await act(async () => host.querySelector('button')!.click()); expect(reload).toHaveBeenCalledTimes(1);
});
it('page render throw has scoped recovery too', async () => {
  const router = createMemoryRouter([{path: '/', element: <><header>Shell</header><Outlet/></>, children: [
    {index: true, element: <Throw/>, errorElement: <RouteErrorRecovery/>},
  ]}]);
  await act(async () => root.render(<RouterProvider router={router}/>)); checkUI(); expect(host.querySelector('header')).not.toBeNull();
});

it('offers an explicit safe new-tab exit without automatic open, reload or storage mutation', async () => {
  localStorage.setItem('trustlaunch_projects', '{invalid raw');
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
  await act(async () => root.render(<AppErrorBoundary><Throw/></AppErrorBoundary>));
  const link = host.querySelector<HTMLAnchorElement>('a[target="_blank"]')!;
  expect(link.href).toBe(window.location.href);expect(link.rel).toBe('noopener noreferrer');
  expect(link.getAttribute('aria-describedby')).toBe('recovery-reload-note');
  expect(host.textContent).toContain('tải lại hoặc mở tab mới');
  expect(open).not.toHaveBeenCalled();expect(reload).not.toHaveBeenCalled();
  expect(localStorage.getItem('trustlaunch_projects')).toBe('{invalid raw');
});
