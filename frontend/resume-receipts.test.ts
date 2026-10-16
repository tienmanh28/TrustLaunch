import {afterEach,expect,it,vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {RegistryGateway} from './src/blockchain/registryGateway';
import {projectRegistryAbi} from './src/blockchain/registry';
const account=`0x${'a'.repeat(40)}` as const,token=`0x${'2'.repeat(40)}` as const;
const hash=`0x${'8'.repeat(64)}` as const,bh=`0x${'b'.repeat(64)}` as const;
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it.each(['missing block','unavailable block','wrong transaction','canonical revert','uppercase block hash'] as const)('Registry receipt: %s preserves identity and never resends',async fault=>{
 const request=vi.fn(async({method}:{method:string})=>{
  if(method==='eth_chainId')return '0xaa36a7';
  if(method==='eth_accounts')return [account];
  if(method==='eth_sendTransaction')return hash;
  throw Error('Unexpected wallet method '+method);
 });
 const provider={isMetaMask:true,request};vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:provider}));
 const g=new RegistryGateway({chainId:11155111,registryAddress:`0x${'1'.repeat(40)}`,registryDeploymentBlock:1n,mockUSDCAddress:token});
 vi.spyOn(g.publicClient,'getChainId').mockResolvedValue(11155111);
 vi.spyOn(g.publicClient,'getBlockNumber').mockResolvedValue(90n);
 vi.spyOn(g.publicClient,'getCode').mockResolvedValue('0x6000');
 const read=vi.spyOn(g.publicClient,'readContract').mockResolvedValue(token as never);
 const input={slug:'resume-receipt',reviewer:token,fundingGoal:100n,fundingDeadline:200n,reviewPeriod:10n,retryPeriod:10n,metadataHash:hash,metadataURI:'ipfs://test',milestones:[{allocation:100n,submissionDeadline:300n,criteriaHash:hash}]};
 vi.spyOn(g.publicClient,'simulateContract').mockResolvedValue({request:{account,address:g.config.registryAddress,abi:projectRegistryAbi,functionName:'createProject',args:[input]}} as never);
 vi.spyOn(g.publicClient,'waitForTransactionReceipt').mockResolvedValue({status:fault==='canonical revert'||fault==='uppercase block hash'?'reverted':'success',transactionHash:fault==='wrong transaction'?`0x${'9'.repeat(64)}`:hash,...(fault==='missing block'?{}:{blockNumber:100n,blockHash:bh}),logs:[]} as never);
 const block=vi.spyOn(g.publicClient,'getBlock');
 if(fault==='unavailable block')block.mockRejectedValue(Error('offline canonical read unavailable'));
 else block.mockResolvedValue({number:100n,hash:fault==='uppercase block hash'?`0x${'B'.repeat(64)}`:bh} as never);
 const update=vi.fn(),phase=fault==='canonical revert'||fault==='uppercase block hash'?'reverted':'confirmation_unknown';
 await expect(g.createProject(account,input,update,provider as unknown as EIP1193Provider)).rejects.toMatchObject({phase,hash});
 expect(update.mock.calls.at(-1)?.[0]).toMatchObject({phase,hash});
 expect(update.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);
 expect(request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);
 expect(read).toHaveBeenCalledTimes(1);
 // Invalid submission identity now fails before any canonical block lookup.
 if(fault==='missing block'||fault==='wrong transaction')expect(block).not.toHaveBeenCalled();else expect(block).toHaveBeenCalledWith({blockNumber:100n});
});
