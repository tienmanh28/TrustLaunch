// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Outlet, RouterProvider, createMemoryRouter} from 'react-router-dom';
import {beforeEach, afterEach, expect, it, vi} from 'vitest';
import {SepoliaReviewerPage} from './SepoliaReviewerPage';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {reviewerFixture} from '../../blockchain/reviewerFixtures.test-support';
import {inspectProvider, selectWalletProvider} from '../../blockchain/walletProvider';
import {notExecutedText, TransactionFlowError} from '../../blockchain/transactions';
import type {ReviewerAction, ReviewerSnapshot} from '../../blockchain/reviewerModel';
import type {TransactionUpdate} from '../../blockchain/types';
import {router} from '../../app/router';
vi.mock('../../blockchain/reviewDiscovery', () => ({discoverInvitations: vi.fn(async (_gateway, account) => ({cursor: {account, next: 101n, through: 100n, candidates: []}, cards: [], complete: true, total: 0, page: 0}))}));
const mocks = vi.hoisted(() => ({read:vi.fn(), execute:vi.fn(), recheck:vi.fn(), change:undefined as (()=>void)|undefined, request:vi.fn(), configured:true}));
vi.mock('../../components/layout/AppLayout', () => ({AppLayout: () => <Outlet/>}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway:class {config={chainId:11155111,registryDeploymentBlock:1n};read=mocks.read;readForDisplay=mocks.read;execute=mocks.execute;recheck=mocks.recheck;}}));
vi.mock('../../blockchain/walletProvider', async original => ({...await original<typeof import('../../blockchain/walletProvider')>(),selectWalletProvider:vi.fn(), inspectProvider:vi.fn(), walletRequestWithTimeout:(promise:Promise<unknown>)=>promise, watchProviderChanges: (_:unknown, callback:()=>void)=>{mocks.change=callback;return ()=>{};}}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(),readReviewerConfig:()=>mocks.configured ? {chainId:11155111,stakingAddress:`0x${'d'.repeat(40)}`,coordinatorAddress:`0x${'e'.repeat(40)}`} : null}));
const first = reviewerFixture().account;
const second = `0x${'b'.repeat(40)}` as const;
const hash = `0x${'f'.repeat(64)}` as const;
let root:Root;
let data:ReviewerSnapshot;
const body = () => document.body.textContent!;
const button = (text:string) => Array.from(document.querySelectorAll('button')).find(node=>node.textContent!.includes(text))!;
const click = async (text:string) => {await act(async()=>button(text).click());if (['Cấp quyền mUSDC','Stake mUSDC','Yêu cầu rút','Hủy yêu cầu rút','Rút về ví'].includes(text)) {const confirm=button('Tiếp tục đến ví');expect(confirm).toBeDefined();await act(async()=>confirm.click());}};
const input = async (id:string, value:string) => {
  const node=document.getElementById(id) as HTMLInputElement;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));});
};
async function mount() {await act(async()=>root.render(<MemoryRouter><SepoliaReviewerPage/></MemoryRouter>));}
beforeEach(()=>{
  vi.clearAllMocks();mocks.request.mockResolvedValue([first]);mocks.configured=true;data=reviewerFixture();
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);
  vi.mocked(selectWalletProvider).mockResolvedValue({provider:{request:mocks.request},label:'MetaMask'} as never);
  vi.mocked(inspectProvider).mockResolvedValue({account:first,detectedChainId:11155111,providerLabel:'MetaMask'} as never);
  mocks.read.mockImplementation(async()=>({...data}));
  mocks.execute.mockImplementation(async (_provider:unknown, _account:unknown, action:ReviewerAction, update:(u:TransactionUpdate)=>void)=>{
    update({phase:'awaiting_signature'});update({phase:'pending',hash});
    if (action.kind==='approve') data.allowance=action.amount;
    if (action.kind==='stake') {data.principal+=action.amount;data.available+=action.amount;data.balance-=action.amount;data.allowance-=action.amount;data.capacity=data.available/100_000_000n;}
    if (action.kind==='requestWithdraw') {data.pending=action.amount;data.available-=action.amount;data.readyAt=data.timestamp+172800n;data.capacity=data.available/100_000_000n;}
    if (action.kind==='cancelWithdraw') {data.available+=data.pending;data.pending=0n;data.readyAt=0n;data.capacity=data.available/100_000_000n;}
    if (action.kind==='withdraw') {data.principal-=data.pending;data.balance+=data.pending;data.pending=0n;data.readyAt=0n;}
    update({phase:'confirmed',hash});return {status:'success',blockNumber:100n};
  });
});
afterEach(async()=>{await act(async()=>root.unmount());});
// The router pulls in every page; loading it here keeps that work out of the test's own time limit.
it('loads the actual lazy /sepolia/reviewer route with the dashboard',async()=>{
  const memory=createMemoryRouter(router.routes,{initialEntries:['/sepolia/reviewer']});
  await act(async()=>root.render(<RouterProvider router={memory}/>));
  await vi.waitFor(async()=>{await act(async()=>{});expect(body()).toContain('Nhiệm vụ Reviewer');},4000);memory.dispose();
});
it('shows public disconnected state without prompting or false balances; connect is explicit',async()=>{
  vi.mocked(inspectProvider).mockResolvedValue({detectedChainId:11155111} as never);
  await mount();expect(body()).toContain('Chế độ công khai');expect(body()).not.toContain('Chưa đọc được');expect(body()).toContain('Kết nối ví để xem nhiệm vụ');expect(document.getElementById('stake-amount')).toBeNull();expect(mocks.request).not.toHaveBeenCalled();expect(mocks.read).not.toHaveBeenCalled();
  vi.mocked(inspectProvider).mockResolvedValue({account:first,detectedChainId:11155111} as never);
  await click('Kết nối ví Reviewer');expect(mocks.request).toHaveBeenCalledWith({method:'eth_requestAccounts'});expect(body()).toContain('300 mUSDC');
});
it('shows an honest unconfigured state without RPC or wallet requests',async()=>{
  mocks.configured=false;await mount();expect(body()).toContain('Hệ thống reviewer chưa được cấu hình');expect(mocks.read).not.toHaveBeenCalled();expect(selectWalletProvider).not.toHaveBeenCalled();
});
it('shows exact balances, active reviews, economic eligibility and collateral capacity',async()=>{
  data={...data,principal:150_000_000n,available:50_000_000n,capacity:0n,eligible:false};await mount();
  expect(body()).toContain('150 mUSDC');expect(body()).toContain('50 mUSDC');expect(body()).toContain('100 mUSDC');expect(body()).toContain('1 / 4');expect(body()).toContain('Có thể nhận thêm 0');expect(body()).toContain('Không đủ stake khả dụng');
});
it('rejects invalid stake inputs and parses exact approval then stakes only on another explicit click',async()=>{
  await mount();await input('stake-amount','0');expect(button('Stake mUSDC').disabled).toBe(true);
  await input('stake-amount','1.0000001');expect(button('Stake mUSDC').disabled).toBe(true);
  await input('stake-amount','12.345678');await click('Cấp quyền mUSDC');
  expect(mocks.execute.mock.calls[0][2]).toEqual({kind:'approve',amount:12345678n});expect(mocks.execute).toHaveBeenCalledTimes(1);expect(body()).toContain('300 mUSDC');
  expect(button('Stake mUSDC').disabled).toBe(false);await click('Stake mUSDC');
  expect(mocks.execute.mock.calls[1][2]).toEqual({kind:'stake',amount:12345678n});expect(body()).toContain('312,345678 mUSDC');expect(mocks.read).toHaveBeenCalledTimes(3);
});
it('skips sufficient allowance and does not submit a duplicate approval',async()=>{
  data.allowance=100_000_000n;await mount();await input('stake-amount','100');await click('Stake mUSDC');expect(mocks.execute.mock.calls[0][2].kind).toBe('stake');expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it.each(['approve','stake'])('shows failed %s without optimistic balances and preserves a reverted hash',async kind=>{
  if(kind==='stake')data.allowance=100_000_000n;
  mocks.execute.mockImplementation(async (_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{
    update({phase:'reverted',hash});throw new TransactionFlowError('reverted',new Error('revert'),hash);
  });
  await mount();await input('stake-amount','100');await click(kind==='approve'?'Cấp quyền mUSDC':'Stake mUSDC');
  expect(body()).toContain('Giao dịch bị hoàn tác, không có hiệu lực');expect(body()).toContain(hash);expect(body()).toContain('300 mUSDC');expect(document.querySelector('[role="alert"]')).not.toBeNull();
});
it('reports a wallet transaction that did not carry out the action as a failure, re-reads the chain and allows a retry',async()=>{
  mocks.execute.mockImplementation(async (_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{
    update({phase:'pending',hash});update({phase:'not_executed',hash,receiptBlockNumber:100n});throw new TransactionFlowError('not_executed',new Error(notExecutedText()),hash,100n);
  });
  await mount();const reads=mocks.read.mock.calls.length;await input('stake-amount','100');await click('Cấp quyền mUSDC');
  expect(document.querySelector('[role="alert"]')!.textContent).toContain('chưa được thực hiện');expect(body()).toContain(hash);expect(body()).not.toContain('✓ Thao tác');
  expect(mocks.read.mock.calls.length).toBeGreaterThan(reads);expect(button('Cấp quyền mUSDC').disabled).toBe(false);
});
it('applies the same rule when an unknown receipt is checked again',async()=>{
  mocks.execute.mockImplementation(async (_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{
    update({phase:'pending',hash});update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('timeout'),hash);
  });
  mocks.recheck.mockRejectedValue(new TransactionFlowError('not_executed',new Error(notExecutedText()),hash,100n));
  await mount();await input('stake-amount','100');await click('Cấp quyền mUSDC');expect(button('Cấp quyền mUSDC').disabled).toBe(true);
  await click('Kiểm tra lại');
  expect(mocks.recheck).toHaveBeenCalledWith(hash,first,{kind:'approve',amount:100_000_000n});
  expect(document.querySelector('[role="alert"]')!.textContent).toContain('chưa được thực hiện');expect(body()).not.toContain('✓ Thao tác');
  expect(button('Cấp quyền mUSDC').disabled).toBe(false);expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('requests only available funds, shows reservation/maturity and refreshes reduced capacity then cancels',async()=>{
  await mount();await input('withdraw-amount','201');expect(button('Yêu cầu rút').disabled).toBe(true);
  await input('withdraw-amount','150');await click('Yêu cầu rút');
  expect(mocks.execute.mock.calls[0][2]).toEqual({kind:'requestWithdraw',amount:150_000_000n});
  expect(body()).toContain('Đang chờ rút: 150 mUSDC');expect(body()).toContain('Có thể nhận thêm 0');expect(body()).toContain('UTC+07:00');expect(button('Rút về ví').disabled).toBe(true);
  await click('Hủy yêu cầu rút');expect(body()).toContain('200 mUSDC');expect(body()).toContain('Có thể nhận thêm 2');expect(document.getElementById('withdraw-amount')).not.toBeNull();
});
it('enables execution at chain maturity and refreshes principal/pending after receipt',async()=>{
  data={...data,pending:50_000_000n,available:150_000_000n,capacity:1n,readyAt:173800n,timestamp:173800n};await mount();
  expect(body()).toContain('Đã đến hạn, có thể rút về ví');await click('Rút về ví');expect(body()).toContain('250 mUSDC');expect(document.getElementById('withdraw-amount')).not.toBeNull();
});
it('clears old account immediately and ignores a stale read arriving after wallet changes',async()=>{
  let resolve!:(s:ReviewerSnapshot)=>void;
  mocks.read.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));await mount();
  vi.mocked(inspectProvider).mockResolvedValue({account:second,detectedChainId:11155111} as never);
  data={...data,account:second,principal:100_000_000n,locked:0n,available:100_000_000n,active:0n,capacity:1n};
  await act(async()=>mocks.change!());await act(async()=>resolve(reviewerFixture()));
  expect(body()).toContain(second);expect(body()).not.toContain(first);expect(body()).not.toContain('300 mUSDC');
});
it('invalidates prepared amount and balances on chain change and never writes on wrong chain',async()=>{
  await mount();await input('stake-amount','100');vi.mocked(inspectProvider).mockResolvedValue({account:first,detectedChainId:1} as never);
  await act(async()=>mocks.change!());expect(body()).toContain('chuyển sang Sepolia');expect(document.getElementById('stake-amount')).toBeNull();expect(body()).not.toContain('300 mUSDC');expect(mocks.execute).not.toHaveBeenCalled();
});
it('keeps prior confirmed state during refresh, disables uncertain actions on RPC failure, and retries manually',async()=>{
  await mount();let reject!:(e:Error)=>void;mocks.read.mockImplementationOnce(()=>new Promise((_,fail)=>{reject=fail;}));
  await act(async()=>button('Cập nhật dữ liệu').click());expect(body()).toContain('300 mUSDC');expect(body()).toContain('Đang cập nhật, chờ vài giây');
  await act(async()=>reject(new Error('RPC read failure')));expect(body()).toContain('Chưa đọc được chain');expect(body()).toContain('300 mUSDC');
  await input('stake-amount','100');expect(button('Cấp quyền mUSDC').disabled).toBe(true);
  // History availability is independent of the current staking RPC snapshot.
  await click('Cập nhật dữ liệu');expect(document.querySelector('.reviewer-workspace > [role="alert"]')).toBeNull();
});
it('preserves unknown hash and sender across account change, blocks resend and rechecks receipt manually',async()=>{
  mocks.execute.mockImplementation(async (_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{
    update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('timeout'),hash);
  });
  await mount();await input('stake-amount','100');await click('Cấp quyền mUSDC');expect(body()).toContain('Chưa xác định được trạng thái xác nhận');expect(body()).toContain(hash);
  vi.mocked(inspectProvider).mockResolvedValue({account:second,detectedChainId:11155111} as never);data.account=second;await act(async()=>mocks.change!());
  expect(body()).toContain(first);expect(body()).toContain(hash);await input('stake-amount','100');expect(button('Cấp quyền mUSDC').disabled).toBe(true);
  mocks.recheck.mockResolvedValue({status:'success',blockNumber:100n});await click('Kiểm tra lại giao dịch');expect(mocks.recheck).toHaveBeenCalledWith(hash,first,{kind:'approve',amount:100_000_000n});expect(mocks.execute).toHaveBeenCalledTimes(1);expect(body()).toContain('Đã xác nhận');
});
it('focus/visibility refresh read-only reviewer discovery without wallet permission requests',async()=>{
  await mount();const count=mocks.read.mock.calls.length;
  await act(async()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pageshow'));});
  expect(mocks.read.mock.calls.length).toBeGreaterThan(count);expect(mocks.request).not.toHaveBeenCalled();
});
it('retains confirmed status/hash while failed post-confirmation readback disables writes',async()=>{
  await mount();await input('stake-amount','100');
  mocks.read.mockRejectedValueOnce(new Error('readback unavailable'));
  await click('Cấp quyền mUSDC');expect(body()).toContain('Đã xác nhận');expect(body()).toContain(hash);expect(body()).toContain('Chưa đọc được chain');expect(button('Cấp quyền mUSDC').disabled).toBe(true);
  await click('Cập nhật dữ liệu');expect(button('Stake mUSDC').disabled).toBe(false);
});
it('keeps both approval and staking hashes',async()=>{
  const secondHash=`0x${'8'.repeat(64)}` as const;
  await mount();await input('stake-amount','100');await click('Cấp quyền mUSDC');
  mocks.execute.mockImplementationOnce(async (_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{update({phase:'confirmed',hash:secondHash});return {status:'success',blockNumber:100n};});
  await click('Stake mUSDC');expect(body()).toContain(hash);expect(body()).toContain(secondHash);expect(body()).toContain('Giao dịch trước đó');
});
it('deduplicates a manual refresh group and makes a stalled read retryable after 30 seconds',async()=>{
  vi.useFakeTimers();
  try {
    let resolve!:(s:ReviewerSnapshot)=>void;
    mocks.read.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));await mount();
    await act(async()=>{button('Cập nhật dữ liệu').click();await vi.advanceTimersByTimeAsync(30_001);});
    expect(mocks.read).toHaveBeenCalledTimes(1);expect(body()).toContain('Chưa đọc được chain');
    await act(async()=>resolve(reviewerFixture()));expect(body()).not.toContain('300 mUSDC');
    await click('Cập nhật dữ liệu');expect(body()).toContain('300 mUSDC');
  } finally {vi.useRealTimers();}
});
it('top-ups preserve pending withdrawal maturity; cancel then re-request starts a new delay',async()=>{
  data={...data,pending:50_000_000n,available:150_000_000n,capacity:1n,readyAt:173800n,allowance:100_000_000n};await mount();
  const original=data.readyAt;await input('stake-amount','10');await click('Stake mUSDC');expect(data.readyAt).toBe(original);expect(body()).toContain('Đang chờ rút: 50 mUSDC');expect(document.getElementById('withdraw-amount')).toBeNull();
  await click('Hủy yêu cầu rút');data.timestamp=2000n;await click('Cập nhật dữ liệu');await input('withdraw-amount','50');await click('Yêu cầu rút');expect(data.readyAt).toBe(174800n);
});
