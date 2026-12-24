// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';

const target = vi.hoisted(() => ({published: false}));
vi.mock('../../app/presentation', async original => ({...await original<object>(), isOwnerReview: () => target.published}));
vi.mock('./Header', () => ({Header: () => null}));
vi.mock('./Sidebar', () => ({Sidebar: () => null, SidebarContent: () => null}));
vi.mock('../../features/taskFlow/TaskContext', () => ({RouteTaskNavigation: () => null}));
import {AppLayout} from './AppLayout';

let host: HTMLDivElement, root: Root, go: (path: string) => void, here = '';
function Spy() {const at = useLocation(); here = at.pathname + at.search; go = useNavigate(); return null;}
const press = (text: string) => act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === text)!.click());
const open = (path: string) => act(async () => root.render(<MemoryRouter initialEntries={[path]}><Routes><Route element={<AppLayout/>}><Route path="*" element={<Spy/>}/></Route></Routes></MemoryRouter>));
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); localStorage.clear(); target.published = false;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); localStorage.clear();});

it('comes back to the same step after a look at the expert page', async () => {
  await open('/bat-dau/tao-du-an?du-an=0xabc');
  await press('Chuyên gia'); expect(here).toBe('/sepolia/projects/0xabc');
  await press('Người mới'); expect(here).toBe('/bat-dau/tao-du-an?du-an=0xabc');
});
it('opens the matching flow from an expert page, and stays put when the visitor has moved on', async () => {
  localStorage.setItem('trustlaunch.presentation', 'advanced');
  await open('/sepolia/reviewer'); await press('Người mới'); expect(here).toBe('/bat-dau/tham-dinh');
  await press('Chuyên gia'); expect(here).toBe('/sepolia/reviewer');
  await act(async () => go('/sepolia/projects/0xdef'));
  await press('Người mới'); expect(here).toBe('/sepolia/projects/0xdef');
});
it('survives moving in and out of a flow on the published site, where there is nothing to choose', async () => {
  target.published = true; await open('/about');
  await act(async () => go('/bat-dau/gop-von')); expect(host.textContent).not.toContain('Chuyên gia');
  await act(async () => go('/about')); expect(here).toBe('/about');
});
