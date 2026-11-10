/** Final actual-chain evidence, never inferred from simulation/local tests. No phase promotion or chain writes. */
import {decodeEventLog,type Hex} from 'viem';
import {observeCommonBlock,type Config,type Rpc} from './phase5Sepolia';
import {STEPS,verifiedRead,verifyRoleHistory,type Artifacts,type Entry,type Roles,type WindowDraft} from './phase5Execution';
import {verifySandboxRoles,historicalAgreement,canonicalReceipt,sameAcrossProviders} from './phase5Readiness';
import {recheckVerifiedHistory} from './phase5Gates';
import {skippedSteps} from './phase5Signing';
/** Intent count derived from STEPS and the Owner-approved skip list, never a fixed literal. */
export function financialIsolation(skipped:readonly number[]){return skipped.length?`${STEPS.length-skipped.length} executed + ${skipped.length} Owner-approved skip (step ${skipped.join(',')}) of ${STEPS.length} exact reviewed intents`:`${STEPS.length} exact reviewed intents`;}
export async function acceptanceSnapshot(c:Config,pair:readonly Rpc[],a:Artifacts,roles:Roles|undefined,window:WindowDraft|undefined,entries:Record<string,Entry>,receipts:Record<string,any>,ids:{timed?:bigint;voting?:bigint},skippedInput?:readonly number[]){
 // Owner-skipped step13 must be explicitly recorded AND have no journal/receipt trace; it is never silently ignored.
 const skipped=skippedSteps(skippedInput?.length?skippedInput:undefined),skip13=skipped.includes(13),required=STEPS.length-skipped.length;
 const complete=Array.from({length:18},(_,i)=>skipped.includes(i+1)?entries[i+1]===undefined&&receipts[i+1]===undefined:entries[i+1]?.status==='VERIFIED'&&!!entries[i+1].hash&&receipts[i+1]?.postconditions?.status==='VERIFIED'&&receipts[i+1]?.receipt?.hash===entries[i+1].hash);
 if(!complete.every(Boolean)||!roles||!window?.points||ids.timed===undefined||ids.voting===undefined)return {status:'LIVE_ACCEPTANCE_INCOMPLETE',verifiedTransactions:complete.filter((x,i)=>x&&!skipped.includes(i+1)).length,requiredTransactions:required,skippedSteps:skipped,phase5PASS:false,signingAllowed:false,executionAllowed:false};
 await recheckVerifiedHistory(pair,receipts);const point=await observeCommonBlock(c,pair),state:Record<string,unknown>={};
 const normalize=(_:string,x:unknown)=>typeof x==='bigint'?x.toString():typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)?x.toLowerCase():x;
 const check=async(name:string,fn:string,args:any[],expected:unknown)=>{const r=await verifiedRead(c,pair,a,name,fn,args,point);state[name+'.'+fn+JSON.stringify(args,normalize)]=r.value;if(JSON.stringify(r.value,normalize)!==JSON.stringify(expected,normalize))throw Error('Final acceptance state mismatch: '+name+'.'+fn);return r.value;};
 const addr=(name:string)=>{const x=c.manifest.contracts.find(x=>x.name===name)?.address;if(!x)throw Error('Final deployed binding missing');return x;},U=10n**18n;
 await check('ProjectToken','totalSupply',[],10000n*U);await check('ProjectToken','balanceOf',[roles.D],9000n*U);await check('ProjectToken','balanceOf',[roles.B],1000n*U);await check('ProjectToken','balanceOf',[addr('ProjectVestingVault')],0n);
 await check('ProjectVestingVault','released',[],1000n*U);await check('ProjectVestingVault','funded',[],true);await check('ProjectVestingVault','beneficiary',[],roles.B);
 for(const k of ['start','cliff','end'])await check('ProjectVestingVault',k,[],BigInt(window.points[k].unix));
 await check('GovernanceVotesFixture','totalSupply',[],1000n*U);await check('GovernanceVotesFixture','getVotes',[roles.D],600n*U);await check('GovernanceVotesFixture','getVotes',[roles.V],400n*U);
 await check('TimelockedProtocolGovernor','state',[ids.timed],7);await check('ProtocolGovernor','state',[ids.voting],4);
 await check('TimelockedProtocolGovernor','proposalVotes',[ids.timed],skip13?[0n,600n*U,0n]:[400n*U,600n*U,0n]);if(skip13)await check('TimelockedProtocolGovernor','hasVoted',[ids.timed,roles.V],false);await check('ProtocolGovernor','proposalVotes',[ids.voting],[0n,600n*U,0n]);
 for(const [name,id]of [['TimelockedProtocolGovernor',ids.timed],['ProtocolGovernor',ids.voting]]as const){const snapshot=await verifiedRead(c,pair,a,name,'proposalSnapshot',[id],point);await check(name,'quorum',[snapshot.value],40n*U);await check('GovernanceVotesFixture','getPastTotalSupply',[snapshot.value],1000n*U);}
 await check('SandboxGovernanceConfig','displayPageSize',[],30n);
 const rolesProof=await verifySandboxRoles(c,pair,Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v.abi]))),history=await verifyRoleHistory(c,pair,a),events:any[]=[];
 for(let step=1;step<=18;step++){
  if(skipped.includes(step))continue;const hash=entries[step].hash;const both=await Promise.all(pair.map(r=>r.read('eth_getTransactionReceipt',[hash])));
  if(!both[0]||!sameAcrossProviders(both,canonicalReceipt)||both[0].status!=='0x1')throw Error('Final receipt/event disagreement');
  await historicalAgreement(pair,BigInt(both[0].blockNumber),both[0].blockHash);
  for(const log of both[0].logs){const contract=c.manifest.contracts.find(x=>x.address?.toLowerCase()===log.address.toLowerCase());if(!contract)continue;if(log.removed||log.transactionHash.toLowerCase()!==hash?.toLowerCase()||log.blockHash!==both[0].blockHash)throw Error('Foreign/removed acceptance log');const event=decodeEventLog({abi:a[contract.name].abi,data:log.data,topics:log.topics,strict:true});events.push({step,hash,contract:contract.name,blockNumber:log.blockNumber,logIndex:log.logIndex,...event});}
 }
 const scheduled=events.filter(x=>x.step===14&&x.contract==='TimelockController'&&x.eventName==='CallScheduled'),executed=events.filter(x=>x.step===15&&x.contract==='TimelockController'&&x.eventName==='CallExecuted');
 if(scheduled.length!==1||executed.length!==1||scheduled[0].args.id!==executed[0].args.id)throw Error('Timelock operation/event mismatch');
 await check('TimelockController','isOperationDone',[scheduled[0].args.id as Hex],true);
 await historicalAgreement(pair,point.block.number,point.block.hash);
 return {status:'CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED',asOf:point.block,namespace:`sepolia/11155111/${c.manifestSHA256}`,contracts:c.manifest.contracts.map(x=>({name:x.name,address:x.address})),verifiedTransactions:required,skippedSteps:skipped,state,roles:rolesProof,roleHistory:history,timelockOperation:scheduled[0].args.id,events,consistency:'Frontend renders this same canonical read-only API projection; candidate receipt hashes/events aligned',financialIsolation:financialIsolation(skipped)+', value0; dedicated TESTVOTE/immutable beneficiary/restricted config; no escrow/treasury actions',finalized:false,phase5PASS:false,residuals:['Owner acceptance review pending',...(skip13?['Step13 vote-timed-against skipped by Owner decision: timed proposal passed 0/600/0 uncontested']:[]),'PROD-REPUTATION-001 OPEN','Phase3/4 FULL PARTIAL','P5-01 production policies deferred','P509-03 legacy wallet coordination residual'],signingAllowed:false,executionAllowed:false};
}
