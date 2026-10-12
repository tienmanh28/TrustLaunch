// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {createMemoryRouter, Outlet, RouterProvider} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HomePage} from '../../pages/HomePage/HomePage';
import {ActivityPage} from '../../pages/ActivityPage/ActivityPage';
import {GuidedModeProvider} from '../guided/GuidedMode';
import {RouteScrollReset} from '../../components/layout/RouteScrollReset';
import {RouteTaskNavigation} from './TaskContext';
import {HOME_ACTIVITY_CONTEXT, HOME_ESCROW_RETURN} from './HomeActivityLink';
vi.mock('../../pages/HomePage/HomeProjectDiscovery', () => ({HomeProjectDiscovery: () => <h2>Khám phá dự án trên testnet</h2>}));
vi.mock('../projects/ProjectContext', () => ({useProjects: () => ({projects: [], globalActivities: [{id:'event-one',type:'PROJECT_CREATED',titleVi:'Dự án thử nghiệm đã được tạo',projectId:'demo-one',projectTitle:'Demo project',actorAddress:'0x1234567890123456789012345678901234567890',txHash:'0x1234567890123456789012345678901234567890',description:'Demo event retained',timestamp:'2026-10-12',status:'Demo'}]})}));
let root: Root, router: ReturnType<typeof createMemoryRouter>;
let scroll: ReturnType<typeof vi.spyOn>, anchor: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true}); localStorage.clear();
  document.body.innerHTML='<div id="root"></div>'; root=createRoot(document.getElementById('root')!);
  scroll=vi.spyOn(window,'scrollTo').mockImplementation(()=>{});
  anchor=vi.spyOn(HTMLElement.prototype,'scrollIntoView').mockImplementation(()=>{});
});
afterEach(async()=>{await act(async()=>root.unmount());router.dispose();vi.restoreAllMocks();});
async function mount(entry: string | {pathname:string;state:unknown}='/') {
  router=createMemoryRouter([{element:<GuidedModeProvider><RouteScrollReset/><RouteTaskNavigation/><Outlet/></GuidedModeProvider>,children:[{path:'/',element:<HomePage/>},{path:'/activity',element:<ActivityPage/>}]}],{initialEntries:[entry]});
  await act(async()=>root.render(<RouterProvider router={router}/>));
}
function link(text:string){return [...document.querySelectorAll<HTMLAnchorElement>('a')].find(el=>el.textContent===text)!;}
async function click(el:HTMLElement){await act(async()=>{el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0}));});}
it('carries context from the real homepage CTA and returns to the open, focused escrow section',async()=>{
  await mount(); await click(link('Xem hoạt động demo'));
  expect(router.state.location.pathname).toBe('/activity'); expect(router.state.location.state).toEqual(HOME_ACTIVITY_CONTEXT);
  expect(document.body.textContent).toContain('Demo event retained');
  const back=link('← Quay lại Smart Contract Escrow');expect(back.getAttribute('href')).toBe(HOME_ESCROW_RETURN);
  scroll.mockClear();await click(back);
  expect(router.state.location.pathname+router.state.location.hash).toBe(HOME_ESCROW_RETURN);
  expect(document.querySelector('#how-it-works-details')?.hasAttribute('open')).toBe(true);
  expect(document.activeElement?.id).toBe('smart-contract-escrow');
  await vi.waitFor(()=>expect(anchor).toHaveBeenCalledWith({block:'start',behavior:'instant'}));
  expect(scroll).not.toHaveBeenCalled();
});
it('keeps the Trang chủ breadcrumb as a distinct top-of-home destination',async()=>{
  await mount();await click(link('Xem hoạt động demo'));scroll.mockClear();await click(link('Trang chủ'));
  expect(router.state.location.pathname).toBe('/');expect(router.state.location.hash).toBe('');
  expect(scroll).toHaveBeenLastCalledWith({top:0,left:0,behavior:'instant'});
  expect(document.querySelector('#how-it-works-details')?.hasAttribute('open')).toBe(false);
});
it.each([null,{}, {homepageReturn:'https://example.com'}, {homepageReturn:'/#other'}])('does not invent return context for direct or unrelated activity state %j',async state=>{
  await mount({pathname:'/activity',state});expect(link('← Quay lại Smart Contract Escrow')).toBeUndefined();
  expect(link('Trang chủ')?.getAttribute('href')).toBe('/');expect(document.body.textContent).toContain('Demo event retained');
});
it('preserves semantic Back/Forward history without adding an extra source entry or redirecting',async()=>{
  await mount();await click(link('Xem hoạt động demo'));
  await act(async()=>router.navigate(-1));expect(router.state.location.pathname+router.state.location.hash).toBe(HOME_ESCROW_RETURN);
  await act(async()=>router.navigate(1));expect(router.state.location.pathname).toBe('/activity');expect(link('← Quay lại Smart Contract Escrow')).toBeDefined();
  await click(link('← Quay lại Smart Contract Escrow'));
  await act(async()=>router.navigate(-1));expect(router.state.location.pathname).toBe('/activity');
  await act(async()=>router.navigate(1));expect(router.state.location.pathname+router.state.location.hash).toBe(HOME_ESCROW_RETURN);
});
it('accepts retained entry state after reload and opens the semantic home anchor directly',async()=>{
  await mount({pathname:'/activity',state:HOME_ACTIVITY_CONTEXT});expect(link('← Quay lại Smart Contract Escrow')).toBeDefined();
  await act(async()=>router.navigate(HOME_ESCROW_RETURN));expect(document.querySelector('#how-it-works-details')?.hasAttribute('open')).toBe(true);
});
it('leaves modified clicks to the ordinary /activity link without changing source history',async()=>{
  await mount();await act(async()=>{link('Xem hoạt động demo').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0,ctrlKey:true}));});
  expect(router.state.location.pathname+router.state.location.hash).toBe('/');expect(link('Xem hoạt động demo').getAttribute('href')).toBe('/activity');
});
it('retains activity search and reset behavior with contextual navigation',async()=>{
  await mount({pathname:'/activity',state:HOME_ACTIVITY_CONTEXT});
  const input=document.querySelector('input')!;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'no matching event');input.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(document.body.textContent).toContain('Không có sự kiện nào phù hợp');
  await click([...document.querySelectorAll('button')].find(el=>el.textContent?.includes('Đặt lại bộ lọc'))!);
  expect(document.body.textContent).toContain('Demo event retained');expect(link('← Quay lại Smart Contract Escrow')).toBeDefined();
});
