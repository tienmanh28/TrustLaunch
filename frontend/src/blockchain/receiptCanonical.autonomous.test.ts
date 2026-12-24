import {afterEach,expect,it,vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {SepoliaGateway} from './gateway';
import {RegistryGateway} from './registryGateway';
import {mockUSDCAbi} from './abi';
import {contractLogs} from './contractLogs.test-support';
import {projectRegistryAbi} from './registry';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));
const account=`0x${'a'.repeat(40)}` as const,token=`0x${'2'.repeat(40)}` as const;
const hash=`0x${'8'.repeat(64)}` as const,receiptHash=`0x${'b'.repeat(64)}` as const,canonicalHash=`0x${'c'.repeat(64)}` as const;
function fakeWallet(){
 const request=vi.fn(async({method}:{method:string})=>{
  if(method==='eth_chainId')return '0xaa36a7';
  if(method==='eth_accounts')return [account];
  if(method==='eth_sendTransaction')return hash;
  throw Error('Unexpected fake wallet method: '+method);
 });
 const provider={isMetaMask:true,request};vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:provider}));return {provider,request};
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('escrow never emits confirmed for a receipt on an orphaned block and retains its submitted hash',async()=>{
 const w=fakeWallet(),gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:token,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:1n});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);await gateway.authorizedAccount();
 vi.spyOn(gateway.publicClient,'simulateContract').mockResolvedValue({request:{account,address:token,abi:mockUSDCAbi,functionName:'faucet',args:[]}} as never);
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockResolvedValue({status:'success',transactionHash:hash,blockNumber:100n,blockHash:receiptHash} as never);
 const block=vi.spyOn(gateway.publicClient,'getBlock').mockResolvedValue({number:100n,hash:canonicalHash} as never),update=vi.fn();
 await expect(gateway.execute(account,{kind:'faucet'},update)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(update.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);expect(update.mock.calls.at(-1)?.[0]).toMatchObject({phase:'confirmation_unknown',hash});
 expect(block).toHaveBeenCalledWith({blockNumber:100n});expect(w.request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);
});
it('Registry rejects an orphaned receipt before emitting confirmed or reading its ProjectCreated logs',async()=>{
 const w=fakeWallet(),gateway=new RegistryGateway({chainId:11155111,registryAddress:`0x${'1'.repeat(40)}`,registryDeploymentBlock:1n,mockUSDCAddress:token});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);vi.spyOn(gateway.publicClient,'getBlockNumber').mockResolvedValue(90n);
 vi.spyOn(gateway.publicClient,'getCode').mockResolvedValue('0x6000');vi.spyOn(gateway.publicClient,'readContract').mockResolvedValue(token as never);
 const input={slug:'canonical-receipt',reviewer:token,fundingGoal:100n,fundingDeadline:200n,reviewPeriod:10n,retryPeriod:10n,metadataHash:hash,metadataURI:'ipfs://test',milestones:[{allocation:100n,submissionDeadline:300n,criteriaHash:hash}]};
 vi.spyOn(gateway.publicClient,'simulateContract').mockResolvedValue({request:{account,address:gateway.config.registryAddress,abi:projectRegistryAbi,functionName:'createProject',args:[input]}} as never);
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockResolvedValue({status:'success',transactionHash:hash,blockNumber:100n,blockHash:receiptHash,logs:[]} as never);
 const block=vi.spyOn(gateway.publicClient,'getBlock').mockResolvedValue({number:100n,hash:canonicalHash} as never),update=vi.fn();
 await expect(gateway.createProject(account,input,update,w.provider as unknown as EIP1193Provider)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(update.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);expect(block).toHaveBeenCalledWith({blockNumber:100n});
 expect(w.request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);
});
it.each(['success','reverted'] as const)('canonical control preserves the exact %s outcome and one fake dispatch',async status=>{
 const w=fakeWallet(),gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:token,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:1n});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);await gateway.authorizedAccount();
 vi.spyOn(gateway.publicClient,'simulateContract').mockResolvedValue({request:{account,address:token,abi:mockUSDCAbi,functionName:'faucet',args:[]}} as never);
 const receipt={status,transactionHash:hash,blockNumber:100n,blockHash:receiptHash,logs:contractLogs({account,address:token,functionName:'faucet'})};
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockResolvedValue(receipt as never);vi.spyOn(gateway.publicClient,'getBlock').mockResolvedValue({number:100n,hash:receiptHash} as never);const update=vi.fn();
 const result=gateway.execute(account,{kind:'faucet'},update);
 if(status==='success')await expect(result).resolves.toMatchObject(receipt);else await expect(result).rejects.toMatchObject({phase:'reverted',hash});
 expect(update.mock.calls.at(-1)?.[0]).toMatchObject({phase:status==='success'?'confirmed':'reverted',hash});
 expect(w.request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);
});
it.each(['unavailable canonical block','missing receipt block metadata'] as const)('%s stays confirmation_unknown without resending',async fault=>{
 const w=fakeWallet(),gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:token,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:1n});
 vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);await gateway.authorizedAccount();
 vi.spyOn(gateway.publicClient,'simulateContract').mockResolvedValue({request:{account,address:token,abi:mockUSDCAbi,functionName:'faucet',args:[]}} as never);
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockResolvedValue({status:'success',transactionHash:hash,...(fault==='missing receipt block metadata'?{}:{blockNumber:100n,blockHash:receiptHash})} as never);
 const block=vi.spyOn(gateway.publicClient,'getBlock').mockRejectedValue(Error('canonical read unavailable')),update=vi.fn();
 await expect(gateway.execute(account,{kind:'faucet'},update)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 if(fault==='missing receipt block metadata')expect(block).not.toHaveBeenCalled();
 expect(w.request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);expect(update.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);
});
