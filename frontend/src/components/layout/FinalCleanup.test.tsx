// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {Sidebar} from './Sidebar';
import {AppLayout} from './AppLayout';
vi.mock('./Header', () => ({Header: () => null}));
vi.mock('./Footer', () => ({Footer: () => null}));
vi.mock('../../blockchain/config', () => ({configuredChainId: () => 11155111, chainLabel: () => 'Sepolia', readRegistryConfig: () => ({})}));
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});localStorage.clear();host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async () => {await act(async () => root.unmount());host.remove();localStorage.clear();});
it('preserves discovery route and groups demo routes outside main navigation', async () => {
 await act(async () => root.render(<MemoryRouter><Sidebar/></MemoryRouter>));
 const nav=host.querySelector('nav')!;
 expect(nav.textContent).toContain('Khám phá dự án');expect(nav.textContent).not.toContain('Dự án on-chain');expect(nav.textContent).not.toContain('demo');
 expect(nav.querySelector('a[href="/sepolia/projects"]')).not.toBeNull();
 expect(nav.querySelector('a[href="/sepolia/dashboard"]')).not.toBeNull();
 expect(nav.querySelector('a[href="/sepolia/create"]')).not.toBeNull();
 expect(nav.querySelector('a[href="/create"]')).toBeNull();
 expect(host.querySelector('.sidebar-demo summary')?.textContent).toBe('Bản mô phỏng cũ');
 expect(host.querySelector('.sidebar-demo a[href="/explore"]')).not.toBeNull();expect(host.querySelector('.sidebar-demo a[href="/activity"]')).not.toBeNull();
});
it.each(['/explore', '/create', '/dashboard', '/projects/opentrace'])('labels demo route %s as browser simulation', async route => {
 await act(async () => root.render(<MemoryRouter initialEntries={[route]}><Routes><Route element={<AppLayout/>}><Route path="*" element={<h1>Demo</h1>}/></Route></Routes></MemoryRouter>));
 expect(host.querySelector('[role="note"]')?.textContent).toContain('chưa được xác minh trên Sepolia');
});
it.each(['/sepolia/projects','/sepolia/reviewer','/sepolia/create','/sepolia/dashboard'])('opens task route %s without the welcome card', async route => {
 await act(async () => root.render(<MemoryRouter initialEntries={[route]}><Routes><Route element={<AppLayout/>}><Route path="*" element={<h1>Task</h1>}/></Route></Routes></MemoryRouter>));
 expect(host.textContent).not.toContain('Chào mừng đến TrustLaunch');expect(host.textContent).toContain('Task');
});
it.each([['/about', 'guided'], ['/', 'advanced']])('shows welcome on the first visit to %s in %s mode', async (route, mode) => {
 localStorage.setItem('trustlaunch.presentation', mode);
 await act(async () => root.render(<MemoryRouter initialEntries={[route]}><Routes><Route element={<AppLayout/>}><Route path="*" element={<><h1>Home</h1><div id="home-onboarding-slot"/></>}/></Route></Routes></MemoryRouter>));
 expect(host.textContent).toContain('Chào mừng đến TrustLaunch');
});
