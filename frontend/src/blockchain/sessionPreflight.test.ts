import {afterEach, expect, it, vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {mockUSDCAbi} from './abi';
import {SepoliaGateway} from './gateway';
import {RegistryGateway} from './registryGateway';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));
const account = `0x${'a'.repeat(40)}` as const;
const token = `0x${'2'.repeat(40)}` as const;
function wallet() {
 const listeners = new Map<string, Set<(value: unknown) => void>>();
 const provider = {isMetaMask: true, request: vi.fn(async ({method}: {method:string}) => {
   if (method === 'eth_chainId') return '0xaa36a7';
   if (method === 'eth_accounts') return [account];
   if (method === 'eth_sendTransaction') return `0x${'8'.repeat(64)}`;
   throw Error(method);
 }), on:(event:string, listener:(value:unknown)=>void)=>{const set=listeners.get(event)??new Set();set.add(listener);listeners.set(event,set);},
 removeListener:(event:string,listener:(value:unknown)=>void)=>listeners.get(event)?.delete(listener)};
 vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: provider}));
 return {provider, emit:(event:string,value:unknown)=>{for (const listener of listeners.get(event)??[]) listener(value);},
 count:()=>[...listeners.values()].reduce((sum,set)=>sum+set.size,0)};
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it.each(['accountsChanged','chainChanged','disconnect'] as const)('escrow rejects %s even when the original identity returns during simulation',async event=>{
 const w=wallet();const gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:token,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:10n});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);
 await gateway.authorizedAccount();
 vi.spyOn(gateway.publicClient,'simulateContract').mockImplementation(async()=>{
   w.emit(event,event==='accountsChanged'?[`0x${'b'.repeat(40)}`]:event==='chainChanged'?'0x1':{code:4900});
   w.emit(event==='disconnect'?'connect':event,event==='accountsChanged'?[account]:'0xaa36a7');
   return {request:{account,address:token,abi:[],functionName:'faucet'}} as never;
 });
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockRejectedValue(Error('mock only: stale send reached polling'));
 await expect(gateway.execute(account,{kind:'faucet'},vi.fn())).rejects.toThrow(/phiên/);
 expect(w.provider.request.mock.calls.some(([r])=>r.method==='eth_sendTransaction')).toBe(false);
 expect(w.count()).toBe(0);
});
it.each(['accountsChanged','chainChanged'] as const)('Registry creation latches %s during simulation and cleans up listeners',async event=>{
 const w=wallet();const gateway=new RegistryGateway({chainId:11155111,registryAddress:`0x${'1'.repeat(40)}`,registryDeploymentBlock:10n,mockUSDCAddress:token});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);
 vi.spyOn(gateway.publicClient,'getBlockNumber').mockResolvedValue(100n);
 vi.spyOn(gateway.publicClient,'getCode').mockResolvedValue('0x6000');
 vi.spyOn(gateway.publicClient,'readContract').mockResolvedValue(token as never);
 vi.spyOn(gateway.publicClient,'simulateContract').mockImplementation(async()=>{
  w.emit(event,event==='accountsChanged'?[`0x${'b'.repeat(40)}`]:'0x1');
  w.emit(event,event==='accountsChanged'?[account]:'0xaa36a7');
  return {request:{account,address:token,abi:[],functionName:'createProject'}} as never;
 });
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockRejectedValue(Error('mock only: stale send reached polling'));
 await expect(gateway.createProject(account,{slug:'session-test',reviewer:token,fundingGoal:100n,fundingDeadline:200n,reviewPeriod:10n,retryPeriod:10n,metadataHash:`0x${'1'.repeat(64)}`,metadataURI:'ipfs://test',milestones:[{allocation:100n,submissionDeadline:300n,criteriaHash:`0x${'1'.repeat(64)}`}]},vi.fn(),w.provider as unknown as EIP1193Provider)).rejects.toThrow(/phiên/);
 expect(w.provider.request.mock.calls.some(([r])=>r.method==='eth_sendTransaction')).toBe(false);expect(w.count()).toBe(0);
});
it('escrow refuses a session change during viem final dispatch, after simulation and signer verification',async()=>{
 const w=wallet();const gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:token,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:10n});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);
 await gateway.authorizedAccount();
 let checks=0;
 w.provider.request.mockImplementation(async({method}:{method:string})=>{
  if(method==='eth_chainId'){
   if(++checks===4){w.emit('accountsChanged',[`0x${'b'.repeat(40)}`]);w.emit('accountsChanged',[account]);}
   return '0xaa36a7';
  }
  if(method==='eth_accounts')return [account];
  if(method==='eth_sendTransaction')return `0x${'8'.repeat(64)}`;
  throw Error(method);
 });
 vi.spyOn(gateway.publicClient,'simulateContract').mockResolvedValue({request:{account,address:token,abi:mockUSDCAbi,functionName:'faucet',args:[]}} as never);
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockRejectedValue(Error('mock only: dispatch reached polling'));
 await expect(gateway.execute(account,{kind:'faucet'},vi.fn())).rejects.toThrow();
 expect(checks).toBe(4);
 expect(w.count()).toBe(0);
 expect(w.provider.request.mock.calls.some(([r])=>r.method==='eth_sendTransaction')).toBe(false);
});
