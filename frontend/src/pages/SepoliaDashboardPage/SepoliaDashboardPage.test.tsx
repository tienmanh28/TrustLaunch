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
vi.mock('../../blockchain/walletProvider', () => ({inspectSelectedWallet:vi.fn(), selectWalletProvider:async()=>({provider:{}}), inspectProvider:async()=> (await import('../../blockchain/walletProvider')).inspectSelectedWallet(11155111).then(r=>r.diagnostic), watchProviderChanges: (_provider:unknown, change:()=>void) => {mocks.change = change; return mocks.unwatch;}}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config={chainId:11155111};}}));
vi.mock('../../blockchain/config', () => ({readRegistryConfig:()=>({chainId:11155111}), readLegacyRegistryConfig:()=>null}));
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
it.each(['Tab không có ví EIP-1193. Hãy mở bằng browser có MetaMask.', 'Chưa có account được cấp quyền. Kết nối ví rồi đọc lại.'])('treats disconnected wallet as an intentional state: %s', async message => {
  vi.mocked(inspectSelectedWallet).mockRejectedValueOnce(new Error(message));
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(document.body.textContent).toContain('Kết nối ví để xem dự án của bạn');
  expect(document.querySelector('[role="alert"]')).toBeNull();
  expect(readPortfolio).not.toHaveBeenCalled();
  expect([...document.querySelectorAll('button')].some(button => button.textContent === 'Kết nối ví')).toBe(true);
});
it('shows a creator-contributed project once in Guided while retaining portfolio totals and Creator action', async () => {
  const {GuidedModeProvider} = await import('../../features/guided/GuidedMode');
  localStorage.setItem('trustlaunch.presentation','guided');
  const id=`0x${'1'.repeat(64)}`;
  const entry={project:{projectId:id,creator:first},state:{creator:first,reviewer:second,account:first,projectState:3,currentMilestoneId:0n,milestones:[{state:5}],creatorWithdrawable:1_000_000n,accountContribution:1_000_000n,accountRefundClaimed:false},refundClaimable:0n};
  vi.mocked(readPortfolio).mockResolvedValue({...data(),contributedTotal:1_000_000n,creatorWithdrawable:1_000_000n,created:[entry],contributed:[entry]} as never);
  await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaDashboardPage/></GuidedModeProvider></MemoryRouter>));
  expect(document.querySelectorAll('li a[href="/sepolia/projects/'+id+'?from=portfolio"]').length).toBe(1);
  expect(document.body.textContent).toContain('Vai trò: Creator');expect(document.body.textContent).toContain('Rút 1 mUSDC');
  expect(document.body.textContent).toContain('Dự án khác đã góp (0)');
  expect([...document.querySelectorAll('dt')].find(node => node.textContent === 'Đã góp (lũy kế)')?.nextElementSibling?.textContent).toBe('1');
  localStorage.removeItem('trustlaunch.presentation');
});

it('subscribes before identity inspection and ignores an old account captured before a switch',async()=>{
 let resolve!:(value:Awaited<ReturnType<typeof inspectSelectedWallet>>)=>void;
 vi.mocked(inspectSelectedWallet).mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
 await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
 expect(mocks.change).toBeDefined();
 vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:second,detectedChainId:11155111}} as never);
 vi.mocked(readPortfolio).mockResolvedValue(data(second));
 await act(async()=>mocks.change!());
 await act(async()=>resolve({selected:{provider:{}},diagnostic:{account:first,detectedChainId:11155111}} as never));
 expect(readPortfolio).toHaveBeenCalledTimes(1);expect(vi.mocked(readPortfolio).mock.calls[0][1]).toBe(second);
 expect(document.body.textContent).not.toContain(first);
});
