// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {Sidebar} from './Sidebar';
vi.mock('../../blockchain/config',()=>({configuredChainId:()=>11155111,chainLabel:()=> 'Sepolia',readRegistryConfig:()=>({})}));
it('has one accessible primary navigation, project deep-link state, and closable mobile navigation',async()=>{
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  await act(async()=>root.render(<MemoryRouter initialEntries={['/sepolia/projects/0x'+'a'.repeat(64)]}><Sidebar/></MemoryRouter>));
  expect(host.querySelectorAll('nav')).toHaveLength(1);
  expect(host.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe('/sepolia/projects');
  expect(host.querySelector('a[href="/research"]')).not.toBeNull();
  const toggle=host.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
  await act(async()=>toggle.click());expect(toggle.getAttribute('aria-expanded')).toBe('true');
  await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})));expect(toggle.getAttribute('aria-expanded')).toBe('false');
  await act(async()=>toggle.click());
  await act(async()=>(host.querySelector('nav a[href="/"]') as HTMLAnchorElement).click());
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(host.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe('/');
 } finally {await act(async()=>root.unmount());host.remove();}
});
