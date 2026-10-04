// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, afterEach, expect, it, vi} from 'vitest';
import {SepoliaDashboardPage} from './SepoliaDashboardPage';
import {readPortfolio} from '../../blockchain/portfolio';
import {inspectSelectedWallet} from '../../blockchain/walletProvider';
const mocks = vi.hoisted(() => ({change: undefined as (() => void) | undefined, unwatch: vi.fn()}));
vi.mock('../../blockchain/portfolio', () => ({readPortfolio:vi.fn()}));
vi.mock('../../blockchain/walletProvider', () => ({inspectSelectedWallet:vi.fn(), watchProviderChanges: (_provider:unknown, change:()=>void) => {mocks.change = change; return mocks.unwatch;}}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config={chainId:11155111};}}));
vi.mock('../../blockchain/config', () => ({readRegistryConfig:()=>({chainId:11155111})}));
const first = `0x${'a'.repeat(40)}` as const;
const second = `0x${'b'.repeat(40)}` as const;
const data = (account = first) => ({account, block:100n, ethBalance:1n, tokenBalance:2000000n, contributedTotal:0n, creatorWithdrawable:0n, refundClaimable:0n, created:[], contributed:[]});
let root:Root;
beforeEach(()=>{
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});document.body.innerHTML='<div id="root"></div>'; root=createRoot(document.getElementById('root')!);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:first,detectedChainId:11155111}} as never);
  vi.mocked(readPortfolio).mockResolvedValue(data());
});
afterEach(async()=>{await act(async()=>root.unmount());vi.resetAllMocks();});
it('uses the selected authorized account and discards old reads after account change',async()=>{
  let resolve:(value:ReturnType<typeof data>)=>void;
  vi.mocked(readPortfolio).mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(vi.mocked(readPortfolio).mock.calls[0][1]).toBe(first);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:second,detectedChainId:11155111}} as never);
  vi.mocked(readPortfolio).mockResolvedValue({...data(),account:second});
  await act(async()=>mocks.change!());
  await act(async()=>resolve!(data()));
  expect(document.body.textContent).toContain(second);expect(document.body.textContent).not.toContain(first);
  expect(mocks.unwatch).toHaveBeenCalled();
});
it('clears live balances on wrong chain and does not read Demo or request wallet permission',async()=>{
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(document.body.textContent).toContain(first);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:first,detectedChainId:1}} as never);
  await act(async()=>mocks.change!());
  expect(document.body.textContent).not.toContain(first);expect(document.body.textContent).toContain('Ví cần ở mạng Sepolia');
  expect(readPortfolio).toHaveBeenCalledTimes(1);
});
