// @vitest-environment happy-dom
import React, {act, StrictMode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Link, useLocation} from 'react-router-dom';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
let root: Root, systemDark: boolean, mediaListeners: Set<() => void>;
let theme: typeof import('./theme'), Toggle: typeof import('./ThemeToggle').ThemeToggle;
const bootstrap=readFileSync('public/theme-init.js','utf8');
beforeEach(async()=>{
  vi.resetModules();Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
  localStorage.clear();document.documentElement.dataset.theme='light';systemDark=false;mediaListeners=new Set();
  vi.spyOn(window,'matchMedia').mockReturnValue({get matches(){return systemDark;},
    addEventListener:(_event:string,fn:()=>void)=>mediaListeners.add(fn),
    removeEventListener:(_event:string,fn:()=>void)=>mediaListeners.delete(fn)} as unknown as MediaQueryList);
  document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);
  theme=await import('./theme');Toggle=(await import('./ThemeToggle')).ThemeToggle;
});
afterEach(async()=>{await act(async()=>root.unmount());vi.restoreAllMocks();});
const render=async(element:React.ReactNode=<Toggle/>)=>act(async()=>root.render(element));
const button=()=>document.querySelector<HTMLButtonElement>('.theme-toggle')!;
const click=async()=>act(async()=>button().click());
const system=async(dark:boolean)=>act(async()=>{systemDark=dark;mediaListeners.forEach(fn=>fn());});
describe('actual pre-paint bootstrap',()=>{
  it.each([[null,false,'light'],[null,true,'dark'],['invalid',true,'dark'],['light',true,'light'],['dark',false,'dark']])('resolves saved %s / system dark %s to %s',(saved,dark,expected)=>{
    const document={documentElement:{dataset:{} as Record<string,string>}};
    runInNewContext(bootstrap,{document,localStorage:{getItem:()=>saved},window:{matchMedia:()=>({matches:dark})}});
    expect(document.documentElement.dataset.theme).toBe(expected);expect(theme.resolveTheme(saved,dark as boolean)).toBe(expected);
  });
  it('falls back to light when storage and media APIs are unavailable',()=>{
    const document={documentElement:{dataset:{} as Record<string,string>}};
    runInNewContext(bootstrap,{document,localStorage:{getItem(){throw Error('blocked');}},window:{}});
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
describe('accessible toggle and preference lifecycle',()=>{
  it('uses a real button with dynamic accessible name and active theme',async()=>{
    await render();expect(button().type).toBe('button');expect(button().getAttribute('aria-label')).toBe('Chuyển sang chế độ tối');expect(button().dataset.themeActive).toBe('light');
    expect(button().querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');await click();
    expect(button().getAttribute('aria-label')).toBe('Chuyển sang chế độ sáng');expect(button().dataset.themeActive).toBe('dark');
  });
  it('persists both explicit selections',async()=>{
    await render();await click();expect(localStorage.getItem(theme.THEME_STORAGE_KEY)).toBe('dark');expect(theme.getTheme()).toBe('dark');
    await click();expect(localStorage.getItem(theme.THEME_STORAGE_KEY)).toBe('light');expect(theme.getTheme()).toBe('light');
  });
  it('follows system changes only until an explicit choice is made',async()=>{
    await render();await system(true);expect(theme.getTheme()).toBe('dark');await click();
    await system(false);await system(true);expect(theme.getTheme()).toBe('light');
  });
  it('honors saved dark over the system on subscription',async()=>{
    localStorage.setItem('trustlaunch-theme','dark');document.documentElement.dataset.theme='dark';vi.resetModules();
    theme=await import('./theme');Toggle=(await import('./ThemeToggle')).ThemeToggle;await render();await system(false);expect(theme.getTheme()).toBe('dark');
  });
  it('preserves DOM form state, parent render count and route across theme switches and navigation',async()=>{
    let renders=0;
    function Page(){renders++;const location=useLocation();return <><Toggle/><input defaultValue="draft"/><Link to="/next">Next</Link><p>{location.pathname}</p></>;}
    const tree=<MemoryRouter><Page/></MemoryRouter>;await render(tree);const input=document.querySelector('input')!;input.value='Unsubmitted project';const before=renders;
    await click();expect(renders).toBe(before);expect(document.querySelector('input')).toBe(input);expect(input.value).toBe('Unsubmitted project');expect(document.querySelector('p')?.textContent).toBe('/');
    await act(async()=>document.querySelector<HTMLAnchorElement>('a')!.click());expect(document.querySelector('p')?.textContent).toBe('/next');expect(theme.getTheme()).toBe('dark');
    await render(tree);expect(theme.getTheme()).toBe('dark');
  });
  it('keeps one media listener under StrictMode and repeated switches, then removes it',async()=>{
    await render(<StrictMode><Toggle/></StrictMode>);expect(mediaListeners.size).toBe(1);for(let i=0;i<30;i++)await click();expect(mediaListeners.size).toBe(1);
    await render(<div/>);expect(mediaListeners.size).toBe(0);
  });
  it('retains the session choice when storage writes are blocked',async()=>{
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('blocked');});await render();await click();await system(false);expect(theme.getTheme()).toBe('dark');
  });
  it('synchronizes another tab and resumes system following when its choice is cleared',async()=>{
    await render();localStorage.setItem('trustlaunch-theme','dark');await act(async()=>window.dispatchEvent(new StorageEvent('storage',{key:'trustlaunch-theme'})));expect(theme.getTheme()).toBe('dark');
    localStorage.removeItem('trustlaunch-theme');await act(async()=>window.dispatchEvent(new StorageEvent('storage',{key:'trustlaunch-theme'})));expect(theme.getTheme()).toBe('light');await system(true);expect(theme.getTheme()).toBe('dark');
  });
});
