import {describe,it,expect} from 'vitest';
import {decodeEventLog,encodeAbiParameters,encodeEventTopics,type Hex} from 'viem';
import {phase4Abi} from '../phase4/abi';
import {evaluateLiveCriteria} from './liveCriteria';
import {liveCriteriaFixture,fixtureHash} from './fixtures/liveCriteriaFixture';

type Fixture=ReturnType<typeof liveCriteriaFixture>;
type Log=Fixture['bundle']['logs'][number];
const decode=(l:Log)=>decodeEventLog({abi:phase4Abi,topics:l.topics as [Hex,...Hex[]],data:l.data});
const check=(f:Fixture)=>evaluateLiveCriteria(f.bundle,f.p,f.record,f.timestamps);
const credits=(f:Fixture,kind:keyof Fixture['record']['cases'])=>f.bundle.logs.filter(l=>{
  const e=decode(l);return e.eventName==='CreditAdded'&&(e.args as any).reviewId===f.record.cases[kind];
});
function rewrite(log:Log,patch:Record<string,unknown>){
  const e=decode(log),args={...e.args,...patch},event:any=phase4Abi.find(x=>x.type==='event'&&x.name===e.eventName);
  log.topics=encodeEventTopics({abi:phase4Abi,eventName:e.eventName,args:args as any}) as Hex[];
  log.data=encodeAbiParameters(event.inputs.filter((x:any)=>!x.indexed),event.inputs.filter((x:any)=>!x.indexed).map((x:any)=>(args as any)[x.name]));
}
const remove=(f:Fixture,log:Log)=>{f.bundle.logs=f.bundle.logs.filter(l=>l!==log);};

describe('credit events required by ChallengeCoordinator._settle',()=>{
  it('preserves the existing valid six-scenario fixture, including two identical uphold credits at distinct log indexes',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'primary-uphold');expect(c).toHaveLength(2);
    expect(c[0].data).toBe(c[1].data);expect(c[0].logIndex).not.toBe(c[1].logIndex);expect(check(f).criteria).toHaveLength(7);
  });
  it('accepts valid records supplied out of array order using canonical log positions',()=>{
    const f=liveCriteriaFixture();f.bundle.logs.reverse();expect(check(f).criteria).toHaveLength(7);
  });
  it.each(['unchallenged','primary-overturn','primary-uphold','backup','fallback-reject'] as const)('rejects a missing reward credit for %s',kind=>{
    const f=liveCriteriaFixture();remove(f,credits(f,kind)[0]);expect(()=>check(f)).toThrow();
  });
  it.each(['primary-overturn','primary-uphold','backup','fallback-reject'] as const)('rejects a missing bond credit for %s',kind=>{
    const f=liveCriteriaFixture();remove(f,credits(f,kind)[1]);expect(()=>check(f)).toThrow();
  });
  it('rejects merging the two required uphold credit emissions into one event with the same total',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'primary-uphold');rewrite(c[0],{amount:20000000n});remove(f,c[1]);expect(()=>check(f)).toThrow();
  });
  it('rejects offsetting incorrect reward and bond amounts even when their total matches',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'primary-uphold');rewrite(c[0],{amount:9000000n});rewrite(c[1],{amount:11000000n});expect(()=>check(f)).toThrow();
  });
  it('requires reward before winning bond, as emitted by _settle',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'primary-overturn');[c[0].logIndex,c[1].logIndex]=[c[1].logIndex,c[0].logIndex];expect(()=>check(f)).toThrow();
  });
  it.each([0n,9999999n,10000001n])('rejects an incorrect reward amount %s',amount=>{
    const f=liveCriteriaFixture();rewrite(credits(f,'unchallenged')[0],{amount});expect(()=>check(f)).toThrow();
  });
  it('rejects a credit with another review identity or beneficiary',()=>{
    const f=liveCriteriaFixture();rewrite(credits(f,'unchallenged')[0],{reviewId:fixtureHash(999)});expect(()=>check(f)).toThrow();
    const g=liveCriteriaFixture();rewrite(credits(g,'unchallenged')[0],{beneficiary:'0x'+'f'.repeat(40)});expect(()=>check(g)).toThrow();
  });
  it('rejects malformed ABI credit data',()=>{
    const f=liveCriteriaFixture();credits(f,'unchallenged')[0].data='0x';expect(()=>check(f)).toThrow();
  });
  it('rejects an additional physical reward emission at another log index',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'unchallenged')[0],final=f.bundle.logs.find(l=>l.blockNumber===c.blockNumber&&decode(l).eventName==='ReviewFinalized')!;
    const extra=structuredClone(c);extra.logIndex=final.logIndex;final.logIndex++;f.bundle.logs.push(extra);expect(()=>check(f)).toThrow();
  });
  it('rejects credit after its finalization event',()=>{
    const f=liveCriteriaFixture(),c=credits(f,'unchallenged')[0],final=f.bundle.logs.find(l=>l.blockNumber===c.blockNumber&&decode(l).eventName==='ReviewFinalized')!;
    [c.logIndex,final.logIndex]=[final.logIndex,c.logIndex];expect(()=>check(f)).toThrow();
  });
  it('rejects credit attributed to a different settlement transaction',()=>{
    const f=liveCriteriaFixture();credits(f,'unchallenged')[0].transactionHash=fixtureHash(999);expect(()=>check(f)).toThrow();
  });
});
