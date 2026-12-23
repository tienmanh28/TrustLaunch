// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {SepoliaProjectsPage} from './SepoliaProjectsPage';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('../../blockchain/deploymentBundle.json', async () => ({default: (await import('../../blockchain/deployments.test-support')).v1TestBundle()}));

const mocks = vi.hoisted(() => ({total: 41n, starts: [] as bigint[], pending: undefined as Promise<void> | undefined, snapshotTotal: undefined as bigint | undefined, failure: false}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(), readRegistryConfig: () => ({chainId:11155111})}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config = {chainId:11155111};}}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: async () => {if (mocks.snapshotTotal !== undefined) return {total:mocks.snapshotTotal}; throw Error('No snapshot fixture');}}));
vi.mock('../../blockchain/readModel', () => ({
  LIVE_NOTICE: 'Đọc trực tiếp từ Sepolia',
  discoverProjects: async (_gateway: unknown, start: bigint) => {
    mocks.starts.push(start);
    await mocks.pending;
    if (mocks.failure) throw Error('Fixture unavailable');
    return {source:'rpc', projects:[], notice:'Fixture', page:{total:mocks.total,snapshotBlock:1n,projectIds:Array.from({length:Number(mocks.total-start>20n?20n:mocks.total>start?mocks.total-start:0n)},(_,i)=>`0x${(start+BigInt(i)+1n).toString(16).padStart(64,'0')}`)}};
  },
  boundedMap: async () => [],
  historicalDiscovery: (snapshot: {total:bigint}) => ({source:'snapshot',projects:[],page:{total:snapshot.total,snapshotBlock:1n,projectIds:[]}}),
}));
vi.mock('../../features/registry/RegistryProjectCard', () => ({RegistryProjectCard: ({project}: {project:{projectId:string}}) => <span>{project.projectId}</span>,RegistryEmptyState: () => <span>Empty</span>}));
let root: Root;
const button = (text:string) => [...document.querySelectorAll('button')].find(b=>b.textContent===text)!;
async function render() {await act(async()=>{root.render(<MemoryRouter><SepoliaProjectsPage/></MemoryRouter>);});}
async function click(text:string) {await act(async()=>{button(text).click();});}
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});mocks.total=41n;mocks.starts=[];mocks.pending=undefined;mocks.snapshotTotal=undefined;mocks.failure=false;document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);});
afterEach(async()=>{await act(async()=>root.unmount());document.body.innerHTML='';});
it('first page disables previous only and next actually loads the middle page',async()=>{await render();expect(button('Trang trước').disabled).toBe(true);expect(button('Trang sau').disabled).toBe(false);await click('Trang sau');expect(mocks.starts).toEqual([0n,20n]);});
it('middle page enables both directions and previous actually loads the first page',async()=>{await render();await click('Trang sau');expect(button('Trang trước').disabled).toBe(false);expect(button('Trang sau').disabled).toBe(false);await click('Trang trước');expect(mocks.starts).toEqual([0n,20n,0n]);});
it('last page disables next only and previous actually loads the middle page',async()=>{await render();await click('Trang sau');await click('Trang sau');expect(button('Trang trước').disabled).toBe(false);expect(button('Trang sau').disabled).toBe(true);await click('Trang sau');expect(mocks.starts).toEqual([0n,20n,40n]);await click('Trang trước');expect(mocks.starts.at(-1)).toBe(20n);});
it.each([0n,1n,20n])('single-page total %s has no pagination wrapper or controls',async total=>{mocks.total=total;await render();expect(button('Trang trước')).toBeUndefined();expect(button('Trang sau')).toBeUndefined();expect(document.querySelector('nav')).toBeNull();expect(mocks.starts).toEqual([0n]);});
it('one item beyond page size is displayed exactly once on the second page',async()=>{mocks.total=21n;await render();expect(document.querySelectorAll('li')).toHaveLength(20);await click('Trang sau');expect(document.querySelectorAll('li')).toHaveLength(1);expect(document.querySelector('nav')?.textContent).toContain('Trang 2 / 2');});
it.each([0n,1n,20n,21n])('resolved refresh shrinking total to %s corrects stale last page',async total=>{await render();await click('Trang sau');await click('Trang sau');mocks.total=total;await click('Cập nhật danh sách');expect(mocks.starts.at(-1)).toBe(total>20n?20n:0n);expect(document.querySelectorAll('li')).toHaveLength(total===0n?0:1+(total===20n?19:0));});
it('shared secondary class does not add aria-disabled or remove enabled buttons from keyboard focus',async()=>{await render();const next=button('Trang sau');expect(next.className).toContain('tl-action--secondary');expect(next.hasAttribute('aria-disabled')).toBe(false);expect(next.tabIndex).toBe(0);next.focus();expect(document.activeElement).toBe(next);});

it('an incomplete historical count never resets the live page while discovery is pending',async()=>{
  await render();await click('Trang sau');await click('Trang sau');
  let resolve!:()=>void;mocks.pending=new Promise<void>(r=>{resolve=r;});mocks.snapshotTotal=1n;
  await click('Cập nhật danh sách');expect(mocks.starts.at(-1)).toBe(40n);expect(button('Trang sau')).toBeUndefined();
  await act(async()=>resolve());expect(mocks.starts).toEqual([0n,20n,40n,40n]);expect(document.querySelector('nav')?.textContent).toContain('Trang 3 / 3');
});
it('an error without data does not show pagination or erase the error',async()=>{mocks.failure=true;await render();expect(document.querySelector('[role=alert]')?.textContent).toContain('Fixture unavailable');expect(document.querySelector('nav')).toBeNull();});
