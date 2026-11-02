import {decodeErrorResult,decodeEventLog,encodeFunctionData,type Hex} from 'viem';
import {phase4Abi} from '../phase4/abi';
import {projectReputation,type CanonicalBundle} from '../phase4/reputation';
import {digest,same,type PilotPolicy} from './policy';

export const LIVE_CASES=['unchallenged','primary-overturn','primary-uphold','backup','fallback-reject','objective-timeout'] as const;
interface NegativeWitness {
  reviewId:Hex;readBlock:string;readBlockHash:Hex;errorName:'Deadline'|'WrongState';request:unknown;
  chainId:number;coordinator:Hex;response:unknown;readTimestamp?:string;
}
export interface LiveRecord {cases:Record<typeof LIVE_CASES[number],Hex>;negativeBeforeWindow:NegativeWitness;negativeDoubleSettlement:NegativeWitness}
const ensure=(value:unknown,message:string)=>{if(!value)throw Error(message);};
const uint=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9]\d*)$/.test(value);

/** Check supplied records only. The caller must independently authenticate RPC blocks,
 * transactions, receipts and revert responses; this function performs no network I/O. */
export function evaluateLiveCriteria(bundle:CanonicalBundle,p:PilotPolicy,record:LiveRecord,timestamps:Record<string,string>){
  if(bundle.sourceKind!=='finalized-rpc'||bundle.chainId!==11155111)throw Error('Actual finalized Sepolia records required');
  const projection=projectReputation(bundle);
  const compare=(a:{blockNumber:string;logIndex:number},b:{blockNumber:string;logIndex:number})=>
    BigInt(a.blockNumber)<BigInt(b.blockNumber)?-1:BigInt(a.blockNumber)>BigInt(b.blockNumber)?1:a.logIndex-b.logIndex;
  const events=bundle.logs.map(l=>({...decodeEventLog({abi:phase4Abi,topics:l.topics as [Hex,...Hex[]],data:l.data,strict:true}),
    blockNumber:l.blockNumber,logIndex:l.logIndex,transactionHash:l.transactionHash})).sort(compare);
  const time=(event:{blockNumber:string})=>{
    const value=timestamps[event.blockNumber];
    ensure(uint(value),'Event block timestamp missing or malformed');return BigInt(value);
  };
  // A single finalized history cannot contain regressing timestamps.
  let previous=-1n;
  for(const e of events){const t=time(e);ensure(t>=previous,'Event block timestamps regress');previous=t;}
  const matching=(id:Hex,name:string)=>events.filter(e=>e.eventName===name&&same((e.args as any).reviewId,id));
  const only=(id:Hex,name:string)=>{
    const found=matching(id,name);ensure(found.length===1,'Exactly one '+name+' event required');return found[0];
  };
  ensure(record?.cases&&Object.keys(record.cases).length===LIVE_CASES.length
    &&LIVE_CASES.every(k=>digest(record.cases[k]))
    &&new Set(LIVE_CASES.map(k=>record.cases[k].toLowerCase())).size===6,'Six distinct review IDs required');
  const projects:string[]=[];
  for(const kind of LIVE_CASES){
    const id=record.cases[kind],review=projection.reviews.find(r=>same(r.id,id));
    ensure(review,'Missing '+kind);const r=review!;projects.push(r.projectId.toLowerCase());
    const proposed=only(id,'ReviewProposed'),accepted=only(id,'ReviewAccepted'),pa=proposed.args as any;
    const reviewDeadline=BigInt(r.reviewDeadline),acceptBy=BigInt(pa.acceptBy),submitted=reviewDeadline-BigInt(p.economics.reviewPeriod);
    ensure(submitted>=0n&&acceptBy===reviewDeadline-86400n&&time(proposed)>=submitted&&time(proposed)<=acceptBy,'Proposal admission clock invalid');
    ensure(time(accepted)>=time(proposed)&&time(accepted)<=acceptBy,'Review acceptance after admission deadline');
    const finalized=only(id,'ReviewFinalized'),a=finalized.args as any,finalTime=time(finalized);
    ensure(same(r.reviewer,p.roles.reviewer),'Unexpected assigned reviewer');
    if(kind==='objective-timeout'){
      ensure(r.status==='timedOut'&&a.timedOut&&a.slash===10000000n&&a.reward===0n&&finalTime>reviewDeadline,'Objective timeout predicate/amount invalid');
    }else{
      ensure(r.status==='finalized'&&!a.timedOut&&a.slash===0n&&a.reward===10000000n,'Invalid subjective settlement');
      const decision=only(id,'DecisionProposed');
      ensure(time(decision)>=time(accepted)&&time(decision)<=reviewDeadline,'Reviewer decision after review deadline');
      ensure(BigInt(r.challengeDeadline!)===time(decision)+BigInt(p.economics.challengePeriod),'Challenge clock differs from policy');
      ensure(finalTime>BigInt(r.challengeDeadline!),'Release before strict challenge deadline or subjective slash');
    }
    if(kind==='unchallenged')ensure(a.approved&&!a.challenged,'Unchallenged approval missing');
    else if(kind!=='objective-timeout'){
      ensure(a.challenged&&r.approval===true,'Expected provisional approval challenged');
      const challenge=only(id,'ChallengeOpened'),opened=challenge.args as any;
      ensure(time(challenge)>=time(only(id,'DecisionProposed'))&&time(challenge)<=BigInt(r.challengeDeadline!),'Challenge after decision window');
      ensure(opened.primaryDeadline===time(challenge)+BigInt(p.economics.primaryPeriod)
        &&opened.backupDeadline===opened.primaryDeadline+BigInt(p.economics.backupPeriod),'Resolver clocks differ from policy');
      ensure(same(opened.challenger,p.roles.challenger)&&opened.bond===BigInt(p.economics.challengeBond),'Bond/actor mismatch');
      const votes=matching(id,'ResolverVoted');
      for(const vote of votes){
        const v=vote.args as any,when=time(vote),members=p.resolvers[v.tier===0?'primary':'backup'];
        ensure(members.some(m=>same(m.address,v.resolver)),'Unauthorized resolver vote evidence');
        ensure(when>=time(challenge)&&(v.tier===0?when<=opened.primaryDeadline:when>opened.primaryDeadline&&when<=opened.backupDeadline),'Resolver vote outside tier deadline');
      }
      if(kind==='fallback-reject'){
        ensure(a.fallbackUsed&&!a.approved&&finalTime>BigInt(r.backupDeadline!)&&p.economics.fallbackRule===1,'Wrong fallback/time');
      }else{
        const tier=kind==='backup'?1:0,approved=kind==='primary-uphold';
        ensure(!a.fallbackUsed&&a.approved===approved,'Quorum result mismatch');
        const voters=new Set(votes.filter(e=>{const v=e.args as any;return v.tier===tier&&v.approved===approved;}).map(e=>String((e.args as any).resolver).toLowerCase()));
        ensure(voters.size>=2,'Approved resolver quorum evidence missing');
        const resolved=only(id,'ChallengeResolved'),lastVote=votes.at(-1);
        ensure(lastVote&&compare(lastVote,resolved)<0&&same(lastVote.transactionHash,resolved.transactionHash)
          &&lastVote.blockNumber===resolved.blockNumber,'Resolution must be emitted by its quorum vote');
      }
    }
    // _settle emits reward first, then bond, even for the same beneficiary.
    // Equal aggregate credit cannot replace either mandatory emission.
    const expected:{beneficiary:string;amount:bigint}[]=[];
    if(!a.timedOut)expected.push({beneficiary:p.roles.reviewer!,amount:10000000n});
    if(a.challenged)expected.push({beneficiary:a.overturned?p.roles.challenger!:p.roles.reviewer!,amount:BigInt(p.economics.challengeBond)});
    const actual=matching(id,'CreditAdded');
    ensure(actual.length===expected.length,'Reward/bond pull credit mismatch');
    for(const [index,e] of actual.entries()){
      const c=e.args as any;ensure(c.amount>0n,'Invalid credit event amount');
      ensure(same(c.beneficiary,expected[index].beneficiary)&&c.amount===expected[index].amount,'Reward/bond pull credit mismatch');
      ensure(compare(e,finalized)<0&&same(e.transactionHash,finalized.transactionHash)
        &&e.blockNumber===finalized.blockNumber,'Credit must bind its settlement transaction');
    }
  }
  ensure(new Set(projects).size===6,'Six separately enrolled scenario projects required');
  const disputed=record.cases['primary-overturn'],unaffected=record.cases.unchallenged;
  const open=only(disputed,'ChallengeOpened'),resolved=only(disputed,'ChallengeResolved'),other=only(unaffected,'ReviewFinalized');
  ensure(compare(open,other)<0&&compare(other,resolved)<0,'Isolation witness: settle another project while dispute is still unresolved');
  const before=record.negativeBeforeWindow,after=record.negativeDoubleSettlement;
  ensure(before?.errorName==='Deadline'&&after?.errorName==='WrongState','Actual pinned RPC negative evidence missing');
  for(const witness of [before,after]){
    ensure(same(witness.reviewId,unaffected)&&witness.chainId===11155111&&same(witness.coordinator,bundle.coordinator)
      &&uint(witness.readBlock)&&digest(witness.readBlockHash),'Pinned negative witness identity missing');
    const height=BigInt(witness.readBlock);
    ensure(height>=BigInt(bundle.deploymentBlock)&&height<=BigInt(bundle.throughBlock),'Negative witness outside finalized range');
    // Non-event witness blocks are checked independently by the acquiring caller.
    const knownHash=bundle.blockHashes[witness.readBlock];
    ensure(!knownHash||same(knownHash,witness.readBlockHash),'Negative witness canonical hash mismatch');
    const request=witness.request as any,call=request?.params?.[0],pin=request?.params?.[1];
    ensure(request?.method==='eth_call'&&Array.isArray(request.params)&&request.params.length===2&&same(call?.to,bundle.coordinator)
      &&same(call?.from,p.roles.finalizer)&&call?.data===encodeFunctionData({abi:phase4Abi,functionName:'finalize',args:[unaffected]})
      &&typeof pin==='string'&&/^(0x[0-9a-fA-F]+|[0-9]+)$/.test(pin)&&BigInt(pin)===height
      &&(call.value===undefined||/^(0x0+|0)$/.test(String(call.value))),'Negative witness pinned finalize request mismatch');
    const response=witness.response as any,data=response?.error?.data?.data??response?.error?.data;
    ensure(typeof data==='string','Negative witness revert response missing');
    ensure(decodeErrorResult({abi:phase4Abi,data:data as Hex}).errorName===witness.errorName,'Negative witness revert mismatch');
  }
  const decision=only(unaffected,'DecisionProposed');
  ensure(BigInt(before.readBlock)>=BigInt(decision.blockNumber)&&BigInt(before.readBlock)<BigInt(other.blockNumber),'Before-window witness must precede finalization');
  ensure(BigInt(after.readBlock)>=BigInt(other.blockNumber),'Double-settlement witness predates finalization');
  const beforeTime=timestamps[before.readBlock]??before.readTimestamp;
  ensure(uint(beforeTime)&&BigInt(beforeTime)<=BigInt(projection.reviews.find(r=>same(r.id,unaffected))!.challengeDeadline!),'Negative before-window witness timestamp missing or late');
  return {criteria:Array.from({length:7},(_,i)=>({id:'P4-'+(i+1),status:'PASS_FINALIZED_PROTOCOL_EVIDENCE'})),projection,
    scope:'Supplied protocol records only; independent RPC receipts/finality and browser/wallet/evidence-availability gates remain required'};
}
