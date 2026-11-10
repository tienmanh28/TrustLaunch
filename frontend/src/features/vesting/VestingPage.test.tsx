// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type {Address} from 'viem';
import {TransactionFlowError} from '../../blockchain/transactions';
import {VestingDashboard, VestingPage} from './VestingPage';
import type {PreparedClaim, VestingGateway} from './gateway';
import type {VestingSnapshot} from './model';
import {saveClaimJournal} from './journal';

const walletMock = vi.hoisted(() => ({account: undefined as Address | undefined, chain: 31337,
  callbacks: new Set<() => void>(), selected: {provider: {request: async () => []}, label:'fixture', source:'window.ethereum', candidateCount:1, isMetaMask:true}}));
vi.mock('../../blockchain/walletProvider', () => ({
  selectWalletProvider: vi.fn(async () => walletMock.selected),
  inspectProvider: vi.fn(async () => ({account:walletMock.account, detectedChainId:walletMock.chain, expectedChainId:31337})),
  watchProviderChanges: (_p: unknown, fn: () => void) => {walletMock.callbacks.add(fn);return()=>walletMock.callbacks.delete(fn);},
}));
vi.mock('../../blockchain/walletReconnect', () => ({reconnectWallet: async () => {walletMock.account=caller;for(const cb of walletMock.callbacks)cb();return{};}}));
const caller=`0x${'1'.repeat(40)}` as const, beneficiary=`0x${'2'.repeat(40)}` as const, vault=`0x${'3'.repeat(40)}` as const;
const hash=`0x${'4'.repeat(64)}` as const;
const config={chainId:31337 as const, rpcUrl:'http://127.0.0.1:8545/',vault};
let host: HTMLDivElement,root:Root,snapshot:VestingSnapshot,gateway:VestingGateway;
const button=(name:string)=>[...host.querySelectorAll('button')].find(b=>b.textContent===name)!;
const click=async(name:string)=>act(async()=>button(name).click());
const preview=()=>({sender:caller,snapshot,vault,data:'0x4e71d92d',chainId:31337} as PreparedClaim);
beforeEach(()=>{
  vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');sessionStorage.clear();walletMock.account=caller;walletMock.chain=31337;walletMock.callbacks.clear();
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});host=document.createElement('div');document.body.append(host);root=createRoot(host);
  snapshot={asset:`0x${'5'.repeat(40)}`,beneficiary,allocation:1000n*10n**18n,start:1000n,cliff:1200n,end:2000n,funded:true,fundedAllocation:1000n*10n**18n,
    vested:500n*10n**18n,released:0n,releasable:500n*10n**18n,beneficiaryBalance:0n,decimals:18,name:'Fixture',symbol:'FIX',blockNumber:10n,blockHash:hash,timestamp:1500n};
  gateway={config,read:vi.fn(async()=>snapshot),prepare:vi.fn(async()=>preview()),send:vi.fn(),recheck:vi.fn()} as unknown as VestingGateway;
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllEnvs();});
async function mount(){await act(async()=>root.render(<VestingDashboard gateway={gateway}/>));}
async function ready(){await mount();await click('Chuẩn bị claim');}
it('renders exact allocation, permissionless beneficiary, dates and progress without approval',async()=>{
  await mount();expect(host.querySelector('[data-testid="total-allocation"]')?.textContent).toBe('1000 FIX');
  expect(host.querySelector('[data-testid="releasable"]')?.textContent).toBe('500 FIX');expect(host.textContent).toContain(beneficiary);
  expect(host.textContent).toContain('50.00%');expect(host.textContent).toContain('Claim không cần approve');
  expect(button('Chuẩn bị claim').disabled).toBe(false);
});
it.each(['before','zero','claimed','unfunded'] as const)('disables claim for %s state',async mode=>{
  if(mode==='before')snapshot={...snapshot,timestamp:1100n,vested:0n,releasable:0n};
  if(mode==='zero')snapshot={...snapshot,released:snapshot.vested,releasable:0n};
  if(mode==='claimed')snapshot={...snapshot,vested:snapshot.allocation,released:snapshot.allocation,releasable:0n};
  if(mode==='unfunded')snapshot={...snapshot,funded:false,fundedAllocation:0n,releasable:0n,vested:0n};
  await mount();expect(button('Chuẩn bị claim').disabled).toBe(true);expect(gateway.send).not.toHaveBeenCalled();
});
it('reads with disconnected wallet and requires explicit connect',async()=>{
  walletMock.account=undefined;await mount();expect(host.textContent).toContain('Ví chưa kết nối');expect(button('Chuẩn bị claim').disabled).toBe(true);
  await click('Kết nối ví Anvil');expect(button('Chuẩn bị claim').disabled).toBe(false);
});
it('blocks wrong network',async()=>{walletMock.chain=11155111;await mount();expect(host.textContent).toContain('Sai mạng ví');expect(button('Chuẩn bị claim').disabled).toBe(true);});
it('does not request wallet confirmation during preview',async()=>{await ready();expect(host.textContent).toContain('Kiểm tra trước xác nhận');expect(host.textContent).toContain('Value: 0 ETH');expect(gateway.send).not.toHaveBeenCalled();});
it('reports RPC failure without stale claim availability',async()=>{vi.mocked(gateway.read).mockRejectedValue(new Error('RPC offline'));await mount();expect(host.textContent).toContain('RPC/state chưa xác minh');expect(host.querySelector('[data-testid="releasable"]')).toBeNull();});
it('clears an unsigned preview when account/chain changes',async()=>{
  await ready();walletMock.chain=11155111;await act(async()=>{for(const cb of walletMock.callbacks)cb();});
  expect(host.querySelector('[aria-label="Claim preview"]')).toBeNull();expect(gateway.send).not.toHaveBeenCalled();
});
it('discards a prepare response that finishes after account change',async()=>{
  let finish!:(p:PreparedClaim)=>void;vi.mocked(gateway.prepare).mockImplementation(()=>new Promise(r=>{finish=r;}));
  await mount();await click('Chuẩn bị claim');walletMock.account=beneficiary;
  await act(async()=>{for(const cb of walletMock.callbacks)cb();finish(preview());});
  expect(host.querySelector('[aria-label="Claim preview"]')).toBeNull();expect(gateway.send).not.toHaveBeenCalled();
});
it.each(['user_rejected','reverted'] as const)('reports %s without claiming success',async phase=>{
  vi.mocked(gateway.send).mockImplementation(async(_p,_s,update)=>{update({phase:'awaiting_signature'});update({phase,hash:phase==='reverted'?hash:undefined});throw new TransactionFlowError(phase,new Error('fixture'));});
  await ready();await click('Xác nhận gửi claim');expect(host.textContent).toContain(phase==='reverted'?'giao dịch đã hoàn tác':'từ chối giao dịch');
  expect(host.textContent).not.toContain('Receipt, Claimed event và state đã xác minh');expect(host.querySelector('[data-testid="released"]')?.textContent).toBe('0 FIX');
});
it('keeps pending sender/hash and blocks duplicate sends, including after remount',async()=>{
  vi.mocked(gateway.send).mockImplementation((_p,_s,update)=>{update({phase:'awaiting_signature'});update({phase:'pending',hash});return new Promise(()=>{});});
  await ready();await click('Xác nhận gửi claim');expect(host.textContent).toContain(hash);expect(host.textContent).toContain('đang chờ receipt');
  await act(async()=>root.unmount());root=createRoot(host);await mount();expect(host.textContent).toContain('Claim trước chưa đối chiếu');expect(button('Chuẩn bị claim').disabled).toBe(true);
  expect(button('Đối chiếu receipt đã gửi')).toBeDefined();expect(gateway.send).toHaveBeenCalledTimes(1);
});
it('keeps ambiguous receipt locked and never reports verified success',async()=>{
  vi.mocked(gateway.send).mockImplementation(async(_p,_s,update)=>{update({phase:'awaiting_signature'});update({phase:'pending',hash});update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('proof missing'),hash);});
  await ready();await click('Xác nhận gửi claim');expect(host.textContent).toContain('Chưa xác minh đủ');expect(button('Chuẩn bị claim').disabled).toBe(true);
});
it('shows confirmed state only after verified receipt and refreshed beneficiary balance',async()=>{
  vi.mocked(gateway.send).mockImplementation(async(_p,_s,update)=>{
    update({phase:'awaiting_signature'});update({phase:'pending',hash});snapshot={...snapshot,released:snapshot.vested,releasable:0n,beneficiaryBalance:snapshot.vested,blockNumber:11n};
    update({phase:'confirmed',hash,receiptBlockNumber:11n});return{receipt:{status:'success',blockNumber:11n,transactionHash:hash},snapshot,amount:snapshot.vested,totalReleased:snapshot.released} as never;
  });
  await ready();await click('Xác nhận gửi claim');expect(host.textContent).toContain('Receipt, Claimed event và state đã xác minh');
  expect(host.querySelector('[data-testid="released"]')?.textContent).toBe('500 FIX');expect(host.querySelector('[data-testid="beneficiary-balance"]')?.textContent).toBe('500 FIX');
});
it('allows read-only receipt recovery for a journal from another current wallet',async()=>{
  saveClaimJournal(config,{sender:caller,hash,phase:'pending'});walletMock.account=beneficiary;
  vi.mocked(gateway.recheck).mockResolvedValue({receipt:{status:'success',blockNumber:11n},snapshot,amount:1n,totalReleased:1n} as never);
  await mount();await click('Đối chiếu receipt đã gửi');expect(gateway.recheck).toHaveBeenCalledWith(hash,caller);expect(host.textContent).toContain(`Sender giao dịch: ${caller}`);
});
it('does not mount the dashboard in public presentation even with an authorized provider',async()=>{
  vi.stubEnv('VITE_APP_PRESENTATION','portfolio-public');vi.stubEnv('VITE_ONCHAIN_CHAIN_ID','31337');vi.stubEnv('VITE_VESTING_RPC_URL',config.rpcUrl);vi.stubEnv('VITE_VESTING_VAULT_ADDRESS',vault);
  await act(async()=>root.render(<VestingPage/>));expect(host.textContent).toContain('chưa được cấu hình');expect(host.textContent).not.toContain('Token Vesting Dashboard');
  expect(host.querySelector('button')).toBeNull();
});
