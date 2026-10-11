// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {SepoliaProjectsPage} from './SepoliaProjectsPage';

const mocks = vi.hoisted(() => ({total: 41n, starts: [] as bigint[]}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(), readRegistryConfig: () => ({chainId:11155111})}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config = {chainId:11155111};}}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: async () => {throw Error('No snapshot fixture');}}));
vi.mock('../../blockchain/readModel', () => ({
  discoverProjects: async (_gateway: unknown, start: bigint) => {
    mocks.starts.push(start);
    return {source:'rpc', projects:[], notice:'Fixture', page:{total:mocks.total,snapshotBlock:1n,projectIds:Array.from({length:Number(mocks.total-start>20n?20n:mocks.total-start)},(_,i)=>`0x${(start+BigInt(i)+1n).toString(16).padStart(64,'0')}`)}};
  },
  boundedMap: async () => [],
}));
vi.mock('../../features/registry/RegistryProjectCard', () => ({RegistryProjectCard: ({project}: {project:{projectId:string}}) => <span>{project.projectId}</span>,RegistryEmptyState: () => <span>Empty</span>}));
let root: Root;
const button = (text:string) => [...document.querySelectorAll('button')].find(b=>b.textContent===text)!;
async function render() {await act(async()=>{root.render(<MemoryRouter><SepoliaProjectsPage/></MemoryRouter>);});}
async function click(text:string) {await act(async()=>{button(text).click();});}
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});mocks.total=41n;mocks.starts=[];document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);});
afterEach(async()=>{await act(async()=>root.unmount());document.body.innerHTML='';});
it('first page disables previous only and next actually loads the middle page',async()=>{await render();expect(button('Trang trước').disabled).toBe(true);expect(button('Trang sau').disabled).toBe(false);await click('Trang sau');expect(mocks.starts).toEqual([0n,20n]);});
it('middle page enables both directions and previous actually loads the first page',async()=>{await render();await click('Trang sau');expect(button('Trang trước').disabled).toBe(false);expect(button('Trang sau').disabled).toBe(false);await click('Trang trước');expect(mocks.starts).toEqual([0n,20n,0n]);});
it('last page disables next only and previous actually loads the middle page',async()=>{await render();await click('Trang sau');await click('Trang sau');expect(button('Trang trước').disabled).toBe(false);expect(button('Trang sau').disabled).toBe(true);await click('Trang sau');expect(mocks.starts).toEqual([0n,20n,40n]);await click('Trang trước');expect(mocks.starts.at(-1)).toBe(20n);});
it.each([0n,1n,20n])('single-page total %s genuinely disables both boundaries',async total=>{mocks.total=total;await render();expect(button('Trang trước').disabled).toBe(true);expect(button('Trang sau').disabled).toBe(true);await click('Trang trước');await click('Trang sau');expect(mocks.starts).toEqual([0n]);});
it('shared secondary class does not add aria-disabled or remove enabled buttons from keyboard focus',async()=>{await render();const next=button('Trang sau');expect(next.className).toContain('tl-action--secondary');expect(next.hasAttribute('aria-disabled')).toBe(false);expect(next.tabIndex).toBe(0);next.focus();expect(document.activeElement).toBe(next);});
