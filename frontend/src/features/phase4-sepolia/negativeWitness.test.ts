import {describe,it,expect} from 'vitest';
import {evaluateLiveCriteria} from './liveCriteria';
import {liveCriteriaFixture} from './fixtures/liveCriteriaFixture';

const kinds=['negativeBeforeWindow','negativeDoubleSettlement'] as const;
const required=['reviewId','chainId','coordinator','readBlock','readBlockHash','errorName','request','response'] as const;
const check=(f:ReturnType<typeof liveCriteriaFixture>)=>evaluateLiveCriteria(f.bundle,f.p,f.record,f.timestamps);

describe.each(kinds)('pinned negative witness: %s',kind=>{
  it('preserves the complete existing captured-request fixture shape',()=>{
    expect(check(liveCriteriaFixture()).criteria).toHaveLength(7);
  });
  it('preserves nested provider revert data and an explicit zero call value',()=>{
    const f=liveCriteriaFixture(),w=f.record[kind] as any;
    w.response.error.data={data:w.response.error.data};w.request.params[0].value='0x0';
    expect(check(f).criteria).toHaveLength(7);
  });
  it.each(required)('rejects missing mandatory field %s',field=>{
    const f=liveCriteriaFixture();delete (f.record[kind] as any)[field];expect(()=>check(f)).toThrow();
  });
  it.each([null,{},[],''])('rejects an empty witness: %j',value=>{
    const f=liveCriteriaFixture();(f.record as any)[kind]=value;expect(()=>check(f)).toThrow();
  });
  it.each([null,{},[],{method:'eth_call',params:[]}])('rejects malformed request content: %j',request=>{
    const f=liveCriteriaFixture();f.record[kind].request=request;expect(()=>check(f)).toThrow();
  });
  it.each([null,{}, {error:{}}, {error:{data:'0x'}}, {error:{data:'0xzz'}}])('rejects missing or malformed revert content: %j',response=>{
    const f=liveCriteriaFixture();f.record[kind].response=response;expect(()=>check(f)).toThrow();
  });
  it('rejects an object masquerading as the captured eth_call params array',()=>{
    const f=liveCriteriaFixture(),request=f.record[kind].request as any;
    request.params={0:request.params[0],1:request.params[1],length:2};
    expect(()=>check(f)).toThrow('Negative witness pinned finalize request mismatch');
  });
});
