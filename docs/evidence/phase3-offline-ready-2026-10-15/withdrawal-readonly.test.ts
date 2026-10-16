import {test,expect} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {encodeEventTopics,encodeAbiParameters,parseAbi} from '../../../frontend/node_modules/viem';
import {readonlyClient,prepareWithdrawal,verifyWithdrawal} from './withdrawal-readonly.mjs';
const root=resolve(import.meta.dirname,'../../../../..');
const {K}=await import(root+'/frontend/scripts/d2m-timeout2-readonly.mjs');
const {wrap,calls}=await import(root+'/docs/evidence/phase3-timeout2-success-sep05-2026-10-14/sep05-policy.mjs');
const revive=(x:any):any=>typeof x==='string'&&/^\d+$/.test(x)?BigInt(x):Array.isArray(x)?x.map(revive):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,revive(v)])):x;
globalThis.fetch=async()=>{throw Error('OFFLINE ONLY: real network forbidden');};
function fixture(){
 const before=revive(JSON.parse(readFileSync(root+'/docs/evidence/phase3-closure-retained-2026-10-14/closure-pass.json','utf8')).after),after=structuredClone(before);
 after.principal=after.pendingWithdrawal=after.availableStake=0n;after.totalPrincipal-=90000000n;after.stakingBalance-=90000000n;after.reviewerBalance+=90000000n;
 const hash=`0x${'d'.repeat(64)}`,blockHash=`0x${'e'.repeat(64)}`,parentHash='0x6dbf8a53e56c07be94f8566d3ac6e6c7f1252c74304d30ceb5bad977b02babf0',number=11910840n;
 const events=parseAbi(['event StakeWithdrawn(address indexed reviewer,uint256 amount)','event Transfer(address indexed from,address indexed to,uint256 amount)']);
 const logs=[{address:K.staking,topics:encodeEventTopics({abi:events,eventName:'StakeWithdrawn',args:{reviewer:K.reviewer}}),data:encodeAbiParameters([{type:'uint256'}],[90000000n])},{address:K.token,topics:encodeEventTopics({abi:events,eventName:'Transfer',args:{from:K.staking,to:K.reviewer}}),data:encodeAbiParameters([{type:'uint256'}],[90000000n])}].map((l,i)=>({...l,transactionHash:hash,blockHash,blockNumber:number,logIndex:i,removed:false}));
 const bounds={action:'withdraw',nonce:99,maxGas:'100000',maxFee:'2000000',maxPriority:'1000000',maxTotalWei:'200000000000'};
 const tx={hash,typeHex:'0x2',chainId:11155111,from:K.reviewer,to:'0xdb9b1e94b5b69df7e401ddbede43491141047db3',value:0n,input:wrap(calls.withdraw),nonce:99,gas:100000n,maxFeePerGas:2000000n,maxPriorityFeePerGas:1000000n,accessList:[],blockHash,blockNumber:number};
 const receipt={status:'success',transactionHash:hash,from:tx.from,to:tx.to,blockHash,blockNumber:number,gasUsed:50000n,effectiveGasPrice:1000000n,logs};
 const block={number,hash:blockHash,parentHash,timestamp:1792120680n,transactions:[tx]};
 const client={getChainId:async()=>11155111,getTransaction:async()=>tx,getTransactionReceipt:async()=>receipt,getBlock:async(q?:any)=>q?.blockNumber===number-1n?{number:number-1n,hash:parentHash}:q?.blockNumber===number?block:{number:number+2n},getLogs:async(q?:any)=>q?.address?.length===2?logs.filter(l=>l.address.toLowerCase()===K.staking.toLowerCase()):logs,readContract:async(q:any)=>{
  const s=q.blockNumber===number-1n?before:after,f=q.functionName,a=q.address.toLowerCase();
  if(a===K.token.toLowerCase()){
   if(f==='balanceOf'){const key=Object.entries({escrowBalance:K.escrow,stakingBalance:K.staking,coordinatorBalance:K.coordinator,creatorBalance:K.creator,reviewerBalance:K.reviewer}).find(([,v])=>String(v).toLowerCase()===q.args[0].toLowerCase())![0];return s[key];}
   return s[f];
  }
  if(a===K.staking.toLowerCase()){
   if(f==='withdrawalReadyAt')return q.blockNumber===number-1n?1792120680n:0n;
   if(f==='WITHDRAWAL_DELAY')return 172800n;
   return s[({locks:'lock',slashCredit:'compensation',coordinator:'stakingCoordinator',token:'stakingToken'} as any)[f]??f];
  }
  if(a===K.coordinator.toLowerCase())return s[({getProject:'project',getReview:'review',getProposal:'proposal',rewardCredit:'reward',reviewIdFor:'reviewDomain',registry:'coordinatorRegistry',token:'coordinatorToken',staking:'coordinatorStaking'} as any)[f]??f];
  if(a===K.escrow.toLowerCase())return f==='getMilestone'?s.milestones[Number(q.args[0])]:s[({contributions:'creatorContribution',refundClaimed:'creatorRefundClaimed',creator:'escrowCreator',reviewer:'escrowReviewer',fundingToken:'escrowToken',enrollmentRegistry:'escrowRegistry'} as any)[f]??f];
  if(a===K.registry.toLowerCase()&&f==='getProject')return s.registryProject;
  throw Error('Unexpected read '+f);
 }};
 return {before,after,hash,receipt,block,client,proposal:{action:'withdraw',bounds},number};
}
test('explicit client is required and wallet/write methods are refused',async()=>{
 expect(()=>readonlyClient(undefined)).toThrow('Explicit');
 const c=readonlyClient({getChainId:async()=>11155111,sendTransaction:()=>{throw Error('must never dispatch');}});
 expect(()=>c.sendTransaction).toThrow('Read-only');
 await expect(prepareWithdrawal(undefined)).rejects.toThrow('Explicit');
});
test('pre-maturity blocks before inventory/simulation',async()=>{
 let reads=0;await expect(prepareWithdrawal({getChainId:async()=>11155111,getBlock:async()=>({timestamp:1792120679n}),readContract:async()=>{reads++;},call:async()=>{reads++;}})).rejects.toThrow('STOP_NOT_MATURE');expect(reads).toBe(0);
});
test('SYNTHETIC canonical receipt flows through accepted verifier and final custody delta',async()=>{
 const f=fixture(),r=await verifyWithdrawal(f.hash,f.proposal,f.client);expect(r.status).toBe('PASS_MATURE_WITHDRAWAL_READONLY_VERIFICATION');expect(r.delta.remainingCustodyRaw).toBe('20000001');expect(r.transactionsSubmitted).toBe(0);
});
for(const fault of ['orphan','wrong hash','fee over cap','immature','peer transaction','duplicate transfer','parent mismatch','log provenance','unrelated accounting mutation'])test('SYNTHETIC withdrawal rejects '+fault,async()=>{
 const f=fixture();
 if(fault==='orphan')f.receipt.blockHash=`0x${'1'.repeat(64)}`;
 if(fault==='wrong hash')f.receipt.transactionHash=`0x${'1'.repeat(64)}`;
 if(fault==='fee over cap')f.receipt.effectiveGasPrice=3000000n;
 if(fault==='immature')f.block.timestamp=1792120679n;
 if(fault==='peer transaction')f.block.transactions.push({...f.block.transactions[0],hash:`0x${'1'.repeat(64)}`});
 if(fault==='duplicate transfer')f.receipt.logs.push({...f.receipt.logs[1],logIndex:2});
 if(fault==='parent mismatch')f.block.parentHash=`0x${'1'.repeat(64)}`;
 if(fault==='log provenance')f.receipt.logs[0].transactionHash=`0x${'1'.repeat(64)}`;
 if(fault==='unrelated accounting mutation')f.after.allowance+=1n;
 await expect(verifyWithdrawal(f.hash,f.proposal,f.client)).rejects.toThrow();
});

const {verifyFinalizedWithdrawal,verifyWithdrawalHistoryGap}=await import('./withdrawal-readonly.mjs');
const {stageWithdrawalHistory}=await import('../../../frontend/stage-withdrawal-history');
const historyBytes=readFileSync(new URL('../../../frontend/public/historical/reviewer-sepolia-v1.json',import.meta.url),'utf8');
const pin=JSON.parse(readFileSync(new URL('../../../frontend/src/blockchain/reviewerHistoryPin.json',import.meta.url),'utf8'));
async function finalizedFixture(){
 const f=fixture(),getBlock=f.client.getBlock;
 f.client.getBlock=async(q?:any)=>q?.blockTag==='finalized'?{number:f.number+2n,hash:`0x${'f'.repeat(64)}`} as any:getBlock(q);
 const canonical=await verifyFinalizedWithdrawal(f.hash,f.proposal,f.client);
 return {f,report:await verifyWithdrawalHistoryGap(canonical,JSON.parse(historyBytes),f.client)};
}
test('SYNTHETIC finalized receipt stages history/pin plus independent SQLite replay without changing canonical files',async()=>{
 const {report}=await finalizedFixture();const r=stageWithdrawalHistory(historyBytes,pin,report);
 expect(r.status).toBe('PASS_OFFLINE_STAGING_ONLY');expect(r.entries).toBe(33);expect(r.published).toBe(false);
 assert.notEqual(r.pin.digest,pin.digest);expect(JSON.parse(historyBytes).logs.length).toBe(32);
 expect(readFileSync(new URL('../../../frontend/public/historical/reviewer-sepolia-v1.json',import.meta.url),'utf8')).toBe(historyBytes);
});
test('SYNTHETIC canonical two-descendant receipt cannot stage a finalized history while finalized head is behind',async()=>{
 const f=fixture(),getBlock=f.client.getBlock;
 f.client.getBlock=async(q?:any)=>q?.blockTag==='finalized'?{number:f.number-1n,hash:`0x${'f'.repeat(64)}`} as any:getBlock(q);
 await expect(verifyFinalizedWithdrawal(f.hash,f.proposal,f.client)).rejects.toThrow('not yet finalized');
});
for(const fault of ['changed pin','missing finality','wrong chain','replaced archive cutoff','wrong log hash','missing history gap','intervening event'])test('SYNTHETIC staging rejects '+fault,async()=>{
 const {report}=await finalizedFixture(),p=structuredClone(pin);
 if(fault==='changed pin')p.digest=`0x${'0'.repeat(64)}`;
 if(fault==='missing finality')delete report.historyFinality;
 if(fault==='wrong chain')report.transaction.chainId=1;
 if(fault==='replaced archive cutoff')report.block='1';
 if(fault==='missing history gap')delete report.historyGap;
 if(fault==='intervening event')report.historyGap.logs.push({...report.historyGap.logs[0],logIndex:999});
 if(fault==='wrong log hash')report.receipt.logs[0].transactionHash=`0x${'1'.repeat(64)}`;
 expect(()=>stageWithdrawalHistory(historyBytes,p,report)).toThrow();
});
for(const fault of ['removed log','foreign emitter','gap log fork','oversized gap'])test('SYNTHETIC gap reader rejects '+fault,async()=>{
 const {f,report}=await finalizedFixture();
 if(fault==='removed log')f.receipt.logs[0].removed=true;
 if(fault==='foreign emitter')f.client.getLogs=async()=>[{...f.receipt.logs[0],address:K.token}];
 if(fault==='gap log fork')f.receipt.logs[0].blockHash=`0x${'1'.repeat(64)}`;
 if(fault==='oversized gap')report.block=String(BigInt(JSON.parse(historyBytes).throughBlock)+64001n);
 await expect(verifyWithdrawalHistoryGap(report,JSON.parse(historyBytes),f.client)).rejects.toThrow();
});
