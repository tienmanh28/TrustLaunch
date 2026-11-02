import {describe,it,expect} from 'vitest';
import {decodeEventLog,encodeAbiParameters,encodeErrorResult,encodeEventTopics,type Hex} from 'viem';
import {phase4Abi} from '../phase4/abi';
import {evaluateLiveCriteria} from './liveCriteria';
import {liveCriteriaFixture,fixtureHash} from './fixtures/liveCriteriaFixture';

type Fixture=ReturnType<typeof liveCriteriaFixture>;
const decoded=(log:Fixture['bundle']['logs'][number])=>decodeEventLog({abi:phase4Abi,topics:log.topics as [Hex,...Hex[]],data:log.data});
function event(f:Fixture,name:string,kind:keyof Fixture['record']['cases']){
  return f.bundle.logs.find(log=>{const e=decoded(log);return e.eventName===name&&(e.args as any).reviewId===f.record.cases[kind];})!;
}
function rewrite(log:Fixture['bundle']['logs'][number],patch:Record<string,unknown>){
  const e=decoded(log),args={...e.args,...patch},abi:any=phase4Abi.find(x=>x.type==='event'&&x.name===e.eventName);
  log.topics=encodeEventTopics({abi:phase4Abi,eventName:e.eventName,args:args as any}) as Hex[];
  log.data=encodeAbiParameters(abi.inputs.filter((x:any)=>!x.indexed),abi.inputs.filter((x:any)=>!x.indexed).map((x:any)=>(args as any)[x.name]));
}
function shiftFrom(f:Fixture,block:string,delta:number,keepClocks=false){
  for(const key of Object.keys(f.timestamps))if(BigInt(key)>=BigInt(block))f.timestamps[key]=String(Number(f.timestamps[key])+delta);
  if(keepClocks)for(const log of f.bundle.logs){
    if(BigInt(log.blockNumber)<BigInt(block))continue;
    const e=decoded(log),time=BigInt(f.timestamps[log.blockNumber]);
    if(e.eventName==='DecisionProposed')rewrite(log,{challengeDeadline:time+BigInt(f.p.economics.challengePeriod)});
    if(e.eventName==='ChallengeOpened')rewrite(log,{primaryDeadline:time+BigInt(f.p.economics.primaryPeriod),backupDeadline:time+BigInt(f.p.economics.primaryPeriod)+BigInt(f.p.economics.backupPeriod)});
  }
  for(const w of [f.record.negativeBeforeWindow,f.record.negativeDoubleSettlement])if('readTimestamp' in w)(w as any).readTimestamp=f.timestamps[w.readBlock];
}
const evaluate=(f:Fixture)=>evaluateLiveCriteria(f.bundle,f.p,f.record,f.timestamps);

describe('offline reconciliation of supplied Phase4 protocol records',()=>{
  it('checks six synthetic paths without claiming real receipt acquisition',()=>expect(evaluate(liveCriteriaFixture()).criteria).toHaveLength(7));
  it('rejects primary votes one second after the primary deadline',()=>{
    const f=liveCriteriaFixture(),v=event(f,'ResolverVoted','primary-overturn');shiftFrom(f,v.blockNumber,99);
    expect(()=>evaluate(f)).toThrow('Resolver vote outside tier deadline');
  });
  it('rejects a backup vote at the last primary second',()=>{
    const f=liveCriteriaFixture();f.timestamps[event(f,'ResolverVoted','backup').blockNumber]='19601';expect(()=>evaluate(f)).toThrow('Resolver vote outside tier deadline');
  });
  it('rejects backup votes one second after the backup deadline',()=>{
    const f=liveCriteriaFixture(),v=event(f,'ResolverVoted','backup');shiftFrom(f,v.blockNumber,3200);expect(()=>evaluate(f)).toThrow('Resolver vote outside tier deadline');
  });
  it('keeps the first backup voting second exclusive of the primary window',()=>{
    const f=liveCriteriaFixture();
    f.timestamps[event(f,'ResolverVoted','backup').blockNumber]='19602';
    f.timestamps[event(f,'ReviewFinalized','backup').blockNumber]='19603';
    expect(evaluate(f).criteria).toHaveLength(7);
  });
  it('keeps the final primary voting second inclusive',()=>{
    const f=liveCriteriaFixture();shiftFrom(f,event(f,'ResolverVoted','primary-uphold').blockNumber,89,true);expect(evaluate(f).criteria).toHaveLength(7);
  });
  it('keeps the final backup voting second inclusive',()=>{
    const f=liveCriteriaFixture();shiftFrom(f,event(f,'ResolverVoted','backup').blockNumber,3199,true);expect(evaluate(f).criteria).toHaveLength(7);
  });
  it('rejects acceptance after the proposal admission window',()=>{
    const f=liveCriteriaFixture();shiftFrom(f,event(f,'ReviewAccepted','unchallenged').blockNumber,2601);expect(()=>evaluate(f)).toThrow();
  });
  it('rejects a decision after the review deadline',()=>{
    const f=liveCriteriaFixture();shiftFrom(f,event(f,'DecisionProposed','primary-overturn').blockNumber,88901);expect(()=>evaluate(f)).toThrow();
  });
  it('rejects a challenge after its decision window',()=>{
    const f=liveCriteriaFixture();shiftFrom(f,event(f,'ChallengeOpened','primary-overturn').blockNumber,3501);expect(()=>evaluate(f)).toThrow();
  });
  it('rejects challenge or tier clocks that differ from the bound policy',()=>{
    const f=liveCriteriaFixture();rewrite(event(f,'DecisionProposed','primary-overturn'),{challengeDeadline:13701n});expect(()=>evaluate(f)).toThrow();
    const g=liveCriteriaFixture();rewrite(event(g,'ChallengeOpened','primary-overturn'),{primaryDeadline:13801n});expect(()=>evaluate(g)).toThrow();
  });
  it('requires timestamps for vote blocks as well as finalization blocks',()=>{
    const f=liveCriteriaFixture();delete f.timestamps[event(f,'ResolverVoted','primary-overturn').blockNumber];expect(()=>evaluate(f)).toThrow();
  });
  it('rejects regressing block timestamps',()=>{
    const f=liveCriteriaFixture();f.timestamps[event(f,'ResolverVoted','primary-overturn').blockNumber]='1';expect(()=>evaluate(f)).toThrow();
  });
  it('does not reuse a project for two separately specified LIVE cases',()=>{
    const f=liveCriteriaFixture(),old=(decoded(event(f,'ReviewProposed','backup')).args as any).projectId,next=(decoded(event(f,'ReviewProposed','primary-uphold')).args as any).projectId;
    f.bundle.logs=f.bundle.logs.filter(l=>{const e=decoded(l);return !(e.eventName==='ProjectEnrolled'&&(e.args as any).projectId===old);});
    rewrite(event(f,'ReviewProposed','backup'),{projectId:next});rewrite(event(f,'ReviewFinalized','backup'),{projectId:next});expect(()=>evaluate(f)).toThrow();
  });
  it('requires the pinned negative witness body, not just an asserted error name',()=>{
    const f=liveCriteriaFixture();f.record.negativeBeforeWindow={reviewId:f.record.cases.unchallenged,errorName:'Deadline'} as any;expect(()=>evaluate(f)).toThrow();
  });
  it('rejects a negative witness calling another coordinator or another payload',()=>{
    const f=liveCriteriaFixture();(f.record.negativeBeforeWindow.request as any).params[0].to='0x'+'f'.repeat(40);expect(()=>evaluate(f)).toThrow();
    const g=liveCriteriaFixture();(g.record.negativeBeforeWindow.request as any).params[0].data='0x';expect(()=>evaluate(g)).toThrow();
  });
  it('rejects a negative witness at another pinned height or hash',()=>{
    const f=liveCriteriaFixture();(f.record.negativeBeforeWindow.request as any).params[1]='0x1';expect(()=>evaluate(f)).toThrow();
    const g=liveCriteriaFixture();g.record.negativeBeforeWindow.readBlockHash=fixtureHash(999);expect(()=>evaluate(g)).toThrow();
  });
  it('rejects a double-settlement witness read before actual finalization',()=>{
    const f=liveCriteriaFixture();f.record.negativeDoubleSettlement.readBlock='13';expect(()=>evaluate(f)).toThrow();
  });
  it('checks actual supplied revert data against the required negative result',()=>{
    const f=liveCriteriaFixture();(f.record.negativeBeforeWindow as any).response.error.data=encodeErrorResult({abi:phase4Abi,errorName:'WrongState'});expect(()=>evaluate(f)).toThrow();
  });
  it('requires the unchallenged reward credit event',()=>{
    const f=liveCriteriaFixture();f.bundle.logs=f.bundle.logs.filter(l=>{const e=decoded(l);return !(e.eventName==='CreditAdded'&&(e.args as any).reviewId===f.record.cases.unchallenged);});expect(()=>evaluate(f)).toThrow();
  });
  it('rejects a reward credit to an unrelated beneficiary',()=>{
    const f=liveCriteriaFixture();rewrite(event(f,'CreditAdded','unchallenged'),{beneficiary:'0x'+'f'.repeat(40)});expect(()=>evaluate(f)).toThrow();
  });
});
