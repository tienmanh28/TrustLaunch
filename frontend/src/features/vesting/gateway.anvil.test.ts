// @vitest-environment happy-dom
import {afterAll, beforeAll, beforeEach, expect, it, vi} from 'vitest';
import type {Hash} from 'viem';
import {startVestingFixture, type VestingFixture} from '../../../scripts/vesting-anvil-fixture';
import {selectWalletProvider, watchProviderChanges} from '../../blockchain/walletProvider';
import {CLAIM_DATA, VestingGateway} from './gateway';
import type {TransactionUpdate} from '../../blockchain/types';
let f: VestingFixture, g: VestingGateway;
let sent = 0, chain = '0x7a69', account: string, checkpoint: Hash | undefined;
const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
const provider = {isMetaMask: true, on: (name: string, fn: (...args: unknown[]) => void) => {if (!listeners.has(name)) listeners.set(name,new Set()); listeners.get(name)!.add(fn);}, removeListener: (n: string, fn: (...args: unknown[]) => void) => listeners.get(n)?.delete(fn),
  request: async ({method, params}: {method: string; params?: unknown}) => {
    if (method === 'eth_chainId') return chain;
    if (method === 'eth_accounts') return [account];
    if (method === 'eth_sendTransaction') sent++;
    return f.client.request({method, params} as never);
  }};
beforeAll(async () => {
  vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp');
  f = await startVestingFixture(); account = f.data.caller;
  Object.defineProperty(window,'ethereum',{value:provider, configurable:true});
  g = new VestingGateway({chainId:31337,rpcUrl:f.data.rpcUrl,vault:f.data.vault});
}, 30_000);
afterAll(async () => {await f?.stop();vi.unstubAllEnvs();});
beforeEach(async()=>{
  vi.restoreAllMocks();sent=0;chain='0x7a69';account=f.data.caller;
  if(checkpoint)await f.testClient.revert({id:checkpoint});checkpoint=await f.testClient.snapshot();
  g=new VestingGateway({chainId:31337,rpcUrl:f.data.rpcUrl,vault:f.data.vault});
});
it('executes actual permissionless Anvil claim with no approval; verifies receipt, event and beneficiary accounting', async () => {
  const selected = await selectWalletProvider(31337);
  const before = await g.read(); expect(before.funded).toBe(true); expect(before.decimals).toBe(18); expect(before.releasable).toBe(0n);
  await expect(g.prepare(selected,f.data.caller,()=>true)).rejects.toThrow(/Không có token/);
  await f.advance(BigInt(f.data.cliff));
  const p = await g.prepare(selected,f.data.caller,()=>true); expect(p.snapshot.beneficiary.toLowerCase()).not.toBe(f.data.caller.toLowerCase());
  const phases: TransactionUpdate[]=[]; const r = await g.send(p,selected,u=>phases.push(u),()=>true);
  expect(r.receipt.status).toBe('success'); expect(r.amount).toBeGreaterThan(0n); expect(r.snapshot.released).toBe(r.totalReleased);
  expect(r.snapshot.beneficiaryBalance).toBe(r.amount); expect(phases.map(x=>x.phase)).toEqual(['awaiting_signature','pending','confirmed']); expect(sent).toBe(1);
  const recovered = await g.recheck(r.receipt.transactionHash,f.data.caller); expect(recovered.snapshot.released).toBe(r.totalReleased);
  await f.advance(BigInt(f.data.end));
  const rest = await g.send(await g.prepare(selected,f.data.caller,()=>true),selected,()=>{},()=>true);
  expect(rest.snapshot.released).toBe(BigInt(f.data.allocation));expect(rest.snapshot.beneficiaryBalance).toBe(BigInt(f.data.allocation));
  await expect(g.prepare(selected,f.data.caller,()=>true)).rejects.toThrow(/Không có token/);expect(sent).toBe(2);
}, 25_000);
it('blocks wrong chain, stale session and foreign receipt identity without any new write', async () => {
  const selected = await selectWalletProvider(31337); const beforeSent=sent;
  chain='0xaa36a7'; await expect(g.prepare(selected,f.data.caller,()=>true)).rejects.toThrow(/chain/);chain='0x7a69';
  await expect(g.prepare(selected,f.data.caller,()=>false)).rejects.toThrow(/phiên/);
  const snapshot=await g.read();
  await expect(g.send({sender:f.data.caller,snapshot,vault:f.data.token,data:'0x',chainId:31337},selected,()=>{},()=>true)).rejects.toThrow(/khớp/);
  expect(sent).toBe(beforeSent);
});
it('invalidates signing if an account event arrives during final simulation',async()=>{
  await f.advance(BigInt(f.data.cliff));const selected=await selectWalletProvider(31337),prepared=await g.prepare(selected,f.data.caller,()=>true);
  const simulate=g.publicClient.simulateContract.bind(g.publicClient);
  vi.spyOn(g.publicClient,'simulateContract').mockImplementationOnce(async request=>{
    const result=await simulate(request as never);account=f.data.deployer;
    for(const callback of listeners.get('accountsChanged')??[])callback([account]);return result as never;
  });
  await expect(g.send(prepared,selected,()=>{},()=>true)).rejects.toThrow(/phiên/);expect(sent).toBe(0);
});
it('rejects a missing Claimed event, mismatched receipt hash and wrong original sender',async()=>{
  await f.advance(BigInt(f.data.cliff));const selected=await selectWalletProvider(31337);
  const result=await g.send(await g.prepare(selected,f.data.caller,()=>true),selected,()=>{},()=>true);
  await expect(g.recheck(result.receipt.transactionHash,f.data.deployer)).rejects.toThrow(/khớp/);
  vi.spyOn(g.publicClient,'getTransactionReceipt').mockResolvedValueOnce({...result.receipt,logs:[]} as never);
  await expect(g.recheck(result.receipt.transactionHash,f.data.caller)).rejects.toThrow(/Claimed/);
  vi.mocked(g.publicClient.getTransactionReceipt).mockResolvedValueOnce({...result.receipt,transactionHash:`0x${'9'.repeat(64)}`} as never);
  await expect(g.recheck(result.receipt.transactionHash,f.data.caller)).rejects.toThrow(/Receipt/);expect(sent).toBe(1);
});
it('recognizes an actually mined reverted repeated claim without reporting payout',async()=>{
  await f.advance(BigInt(f.data.end));const selected=await selectWalletProvider(31337);
  await g.send(await g.prepare(selected,f.data.caller,()=>true),selected,()=>{},()=>true);
  const hash=await f.wallet.sendTransaction({account:f.data.caller,to:f.data.vault,data:CLAIM_DATA,gas:200_000n});
  expect((await f.client.waitForTransactionReceipt({hash})).status).toBe('reverted');
  const checked=await g.recheck(hash,f.data.caller);expect(checked.receipt.status).toBe('reverted');expect(checked.amount).toBe(0n);
  expect(checked.snapshot.released).toBe(BigInt(f.data.allocation));
}, 25_000); // Two real transactions/receipt reconciliation can exceed Vitest's 5s unit-test default on CI.
