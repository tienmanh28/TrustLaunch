import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ReviewerGateway} from './reviewerGateway';
import {reviewConfig,reviewFixture,projectId,proposalId,reviewId} from './reviewFixtures.test-support';
import {reviewerFixture} from './reviewerFixtures.test-support';
import {selectWalletProvider,watchProviderChanges} from './walletProvider';
import {WrongNetworkError} from './transactions';
import type {ReviewerAction} from './reviewerModel';
const account=reviewerFixture().account, amount=1n, snapshot=reviewFixture().review.snapshot;
const actions:ReviewerAction[]=[
 {kind:'approve',amount},{kind:'stake',amount},{kind:'requestWithdraw',amount},{kind:'cancelWithdraw'},{kind:'withdraw'},
 {kind:'registerProject',projectId,amount},{kind:'approveReviewBudget',projectId,amount},
 {kind:'cancelProposal',projectId,proposalId},{kind:'expireProposal',projectId,proposalId},
 {kind:'proposeReview',projectId,milestoneId:0n,reviewer:account}, {kind:'acceptReview',projectId,proposalId},
 {kind:'recordDecision',projectId,reviewId,snapshot,approved:true,rationaleHash:reviewId},{kind:'settleTimeout',projectId,reviewId,snapshot},
 {kind:'claimRewards',amount},{kind:'claimSlashCredit',amount},{kind:'closeProjectBudget',projectId,amount},{kind:'claimProjectRefund',projectId,amount},
];
let chain:string, current:string,provider:any,listeners:Map<string,Set<(v:unknown)=>void>>,gateway:ReviewerGateway;
const emit=(event:string,value:unknown)=>{for(const fn of [...listeners.get(event)??[]])fn(value);};
beforeEach(()=>{
 chain='0x2105';current=account;listeners=new Map();
 provider={isMetaMask:true,request:vi.fn(async({method}:{method:string})=>{
  if(method==='eth_chainId')return chain;if(method==='eth_accounts')return[current];
  throw Error('FORBIDDEN MOCK WALLET METHOD '+method);
 }),on:(e:string,f:(v:unknown)=>void)=>{const set=listeners.get(e)??new Set();set.add(f);listeners.set(e,set);},removeListener:(e:string,f:(v:unknown)=>void)=>listeners.get(e)?.delete(f)};
 vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:provider}));
 gateway=new ReviewerGateway(reviewConfig);
 vi.spyOn(gateway.publicClient,'simulateContract').mockRejectedValue(Error('UNEXPECTED PUBLIC SIMULATION'));
 vi.spyOn(gateway.publicClient,'waitForTransactionReceipt').mockRejectedValue(Error('UNEXPECTED RECEIPT POLL'));
});
afterEach(()=>{expect(provider.request.mock.calls.every(([r]:any)=>['eth_chainId','eth_accounts'].includes(r.method))).toBe(true);vi.restoreAllMocks();vi.unstubAllGlobals();});
it.each(actions)('Base8453 rejects $kind before public reads, simulation or wallet dispatch',async action=>{
 const selected=await selectWalletProvider(11155111),read=vi.spyOn(gateway,'read');
 const block=vi.spyOn(gateway.publicClient,'getBlockNumber'),contract=vi.spyOn(gateway.publicClient,'readContract');
 await expect(gateway.execute(selected,account,action,vi.fn())).rejects.toBeInstanceOf(WrongNetworkError);
 expect(read).not.toHaveBeenCalled();expect(block).not.toHaveBeenCalled();expect(contract).not.toHaveBeenCalled();
 expect(gateway.publicClient.simulateContract).not.toHaveBeenCalled();expect(gateway.publicClient.waitForTransactionReceipt).not.toHaveBeenCalled();
});
it('uses the fresh provider chain, so Base→Sepolia reaches only the intentionally stopped read preflight',async()=>{
 const selected=await selectWalletProvider(11155111);const read=vi.spyOn(gateway,'read').mockRejectedValue(Error('READ_PREFLIGHT_SENTINEL'));
 chain='0xaa36a7';emit('chainChanged',chain);
 await expect(gateway.execute(selected,account,{kind:'withdraw'},vi.fn())).rejects.toThrow('READ_PREFLIGHT_SENTINEL');
 expect(read).toHaveBeenCalledOnce();expect(gateway.publicClient.simulateContract).not.toHaveBeenCalled();
});
it('rejects a different account on Sepolia before simulation',async()=>{
 chain='0xaa36a7';const selected=await selectWalletProvider(11155111);current=`0x${'9'.repeat(40)}`;
 await expect(gateway.execute(selected,account,{kind:'withdraw'},vi.fn())).rejects.toThrow('account');
 expect(gateway.publicClient.simulateContract).not.toHaveBeenCalled();
});
it.each(['approve','stake','requestWithdraw','cancelWithdraw','withdraw'] as const)('switch to Base during %s simulation never reaches signing',async kind=>{
 chain='0xaa36a7';const selected=await selectWalletProvider(11155111);
 const s={...reviewerFixture(),allowance:100_000_000n};if(kind==='cancelWithdraw'||kind==='withdraw')Object.assign(s,{pending:1n,readyAt:1n,available:199_999_999n});
 vi.spyOn(gateway,'read').mockResolvedValue(s);
 vi.mocked(gateway.publicClient.simulateContract).mockImplementation(async()=>{chain='0x2105';emit('chainChanged',chain);return {request:{}} as never;});
 await expect(gateway.execute(selected,account,(['cancelWithdraw','withdraw'].includes(kind)?{kind}:{kind,amount:1n}) as ReviewerAction,vi.fn())).rejects.toThrow('mạng khác (chain ID 8453). Hãy chuyển sang chain ID 11155111');
 expect(gateway.publicClient.simulateContract).toHaveBeenCalledOnce();expect(gateway.publicClient.waitForTransactionReceipt).not.toHaveBeenCalled();
});
it('a mounted caller generation invalidates a Sepolia→Base→Sepolia round trip during withdrawal preparation',async()=>{
 chain='0xaa36a7';const selected=await selectWalletProvider(11155111);let generation=0;const unwatch=watchProviderChanges(provider,()=>{++generation;});
 vi.spyOn(gateway,'read').mockResolvedValue({...reviewerFixture(),pending:1n,readyAt:1n,available:199_999_999n});
 vi.mocked(gateway.publicClient.simulateContract).mockImplementation(async()=>{chain='0x2105';emit('chainChanged',chain);chain='0xaa36a7';emit('chainChanged',chain);return {request:{}} as never;});
 try{await expect(gateway.execute(selected,account,{kind:'withdraw'},vi.fn(),()=>generation===0)).rejects.toThrow(/phiên/);expect(generation).toBe(2);}finally{unwatch();}
});
