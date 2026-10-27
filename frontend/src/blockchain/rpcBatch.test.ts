import {afterEach, expect, it, vi} from 'vitest';
import {makeReadOnlyBatchFetch, RPC_BATCH_POLICY} from './rpcBatch';
import {makeRpcLanes, RPC_POLICY} from './rpcTransport';
type Q = {id: number|string; jsonrpc: string; method: string; params?: unknown[]};
const url='https://primary.test',other='https://secondary.test';
const code=(id:number|string,block='0x64'):Q=>({id,jsonrpc:'2.0',method:'eth_getCode',params:[`0x${'1'.repeat(40)}`,block]});
const block=(id:number):Q=>({id,jsonrpc:'2.0',method:'eth_getBlockByNumber',params:['0x64',false]});
const response=(rows:unknown,status=200)=>new Response(JSON.stringify(rows),{status});
const send=(fetcher:typeof fetch,q:Q,signal?:AbortSignal,endpoint=url)=>fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',body:JSON.stringify(q),signal});
const req=(init?:RequestInit)=>JSON.parse(init!.body as string) as Q|Q[];
const respond=(body:Q|Q[])=>Array.isArray(body)?body.map(q=>({jsonrpc:'2.0',id:q.id,result:q.method==='eth_getCode'?'0x1234':{hash:'0xabc',number:'0x64'}})):{jsonrpc:'2.0',id:body.id,result:body.method==='eth_chainId'?'0xaa36a7':body.method==='eth_getCode'?'0x1234':{hash:'0xabc',number:'0x64'}};
afterEach(()=>vi.useRealTimers());
it('maps reordered results by unique wire IDs, even when original callers reuse an ID',async()=>{
 const actual=vi.fn(async(_url,init)=>{const rows=req(init) as Q[];return response(rows.map(q=>({jsonrpc:'2.0',id:q.id,result:q.method==='eth_getCode'?'0x1234':{hash:'0xabc'}})).reverse());}) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual);
 const [a,b]=await Promise.all([send(batch,code(7)),send(batch,block(7))]);
 expect(await a.json()).toEqual({jsonrpc:'2.0',id:7,result:'0x1234'});expect(await b.json()).toEqual({jsonrpc:'2.0',id:7,result:{hash:'0xabc'}});
 const rows=req(vi.mocked(actual).mock.calls[0][1]) as Q[];expect(new Set(rows.map(q=>q.id)).size).toBe(2);expect(actual).toHaveBeenCalledTimes(1);
});
it.each(['missing','duplicate','extra','null','wrong_version','both_result_error','neither_result_error','string_id','malformed_error','scalar','bad_json'])( 'fails closed for %s batch responses before releasing any member',async mode=>{
 const actual=vi.fn(async(_url,init)=>{
  const rows=respond(req(init)) as Record<string,unknown>[];
  if(mode==='missing')rows.pop();if(mode==='duplicate')rows[1]={...rows[0]};if(mode==='extra')rows.push({...rows[0],id:999});
  if(mode==='null')rows[0]=null as never;if(mode==='wrong_version')rows[0].jsonrpc='1.0';
  if(mode==='both_result_error')rows[0].error={code:-32005,message:'rate limit'};
  if(mode==='neither_result_error')delete rows[0].result;if(mode==='string_id')rows[0].id=String(rows[0].id);
  if(mode==='malformed_error'){delete rows[0].result;rows[0].error={code:'bad',message:'wrong'};}
  if(mode==='scalar')return response(rows[0]);if(mode==='bad_json')return new Response('not json');return response(rows);
 }) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual),results=await Promise.allSettled([send(batch,code(1)),send(batch,block(2))]);
 expect(results.every(r=>r.status==='rejected')).toBe(true);expect(actual).toHaveBeenCalledTimes(1);
});
it('preserves partial member errors and successful values without converting errors to zero',async()=>{
 const actual=vi.fn(async(_url,init)=>{const rows=req(init) as Q[];return response([{jsonrpc:'2.0',id:rows[1].id,error:{code:-32005,message:'rate limit'}},{jsonrpc:'2.0',id:rows[0].id,result:'0x1234'}]);}) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual),[a,b]=await Promise.all([send(batch,code(1)),send(batch,block(2))]);
 expect(await a.json()).toMatchObject({id:1,result:'0x1234'});expect(await b.json()).toEqual({jsonrpc:'2.0',id:2,error:{code:-32005,message:'rate limit'}});
});
it.each([400,413,415,200])('disables unsupported array transport and falls back once per endpoint, status %s',async status=>{
 const actual=vi.fn(async(_url,init)=>{const q=req(init);if(Array.isArray(q))return response({jsonrpc:'2.0',id:null,error:{code:-32600,message:'batch unsupported'}},status);return response(respond(q));}) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual);
 expect((await Promise.all([send(batch,code(1)),send(batch,code(2))])).every(r=>r.ok)).toBe(true);
 await Promise.all([send(batch,code(3)),send(batch,code(4))]);
 expect(vi.mocked(actual).mock.calls.filter(([,init])=>Array.isArray(req(init)))).toHaveLength(1);expect(actual).toHaveBeenCalledTimes(5);
});
it('does not reinterpret a malformed scalar error as batch support failure',async()=>{
 const actual=vi.fn(async()=>response({error:{code:-32600}})) as unknown as typeof fetch;
 const shared=makeReadOnlyBatchFetch(actual);const results=await Promise.allSettled([send(shared,code(3)),send(shared,code(4))]);
 expect(results.every(v=>v.status==='rejected')).toBe(true);expect(actual).toHaveBeenCalledTimes(1);
});
it('never groups different blocks or endpoints, and never batches simulations, head or chain verification',async()=>{
 const actual=vi.fn(async(_url,init)=>response(respond(req(init)))) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual);
 await Promise.all([send(batch,code(1)),send(batch,code(2,'0x65')),send(batch,code(3),undefined,other),
  send(batch,{id:4,jsonrpc:'2.0',method:'eth_call',params:[{to:`0x${'2'.repeat(40)}`,data:'0x1234'},'0x64']}),
  send(batch,{id:5,jsonrpc:'2.0',method:'eth_blockNumber'}),send(batch,{id:6,jsonrpc:'2.0',method:'eth_chainId'})]);
 expect(actual).toHaveBeenCalledTimes(6);expect(vi.mocked(actual).mock.calls.every(([,init])=>!Array.isArray(req(init)))).toBe(true);
});
it.each(['eth_sendTransaction','eth_sendRawTransaction','wallet_sendTransaction','wallet_sendCalls','eth_sign','eth_signTypedData_v4','eth_requestAccounts','wallet_requestPermissions'])('refuses %s at the HTTP adapter boundary',async method=>{
 const actual=vi.fn() as unknown as typeof fetch;
 await expect(send(makeReadOnlyBatchFetch(actual),{jsonrpc:'2.0',id:1,method})).rejects.toThrow('read-only');expect(actual).not.toHaveBeenCalled();
});
it('caps actual arrays at8 and separates requests whose payload exceeds the byte cap',async()=>{
 const actual=vi.fn(async(_url,init)=>response(respond(req(init)))) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual);
 await Promise.all(Array.from({length:17},(_,i)=>send(batch,code(i))));
 expect(vi.mocked(actual).mock.calls.map(([,init])=>{const q=req(init);return Array.isArray(q)?q.length:1;})).toEqual([8,8,1]);
 vi.mocked(actual).mockClear();const small=makeReadOnlyBatchFetch(actual,{...RPC_BATCH_POLICY,maxBytes:200});
 await Promise.all([send(small,code(1)),send(small,code(2))]);expect(actual).toHaveBeenCalledTimes(2);
});
it('aborting one member never cancels another member or leaks its result',async()=>{
 let complete!:(response:Response)=>void;let sent!:Q[];
 const actual=vi.fn(async(_url,init)=>{sent=req(init) as Q[];return new Promise<Response>(r=>{complete=r;});}) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual),a=new AbortController(),b=new AbortController();
 const first=send(batch,code(1),a.signal),assertion=expect(first).rejects.toMatchObject({name:'AbortError'});
 const second=send(batch,code(2),b.signal);await new Promise(r=>setTimeout(r,15));a.abort();await assertion;
 expect(vi.mocked(actual).mock.calls[0][1]?.signal?.aborted).toBe(false);
 complete(response(respond(sent)));expect(await (await second).json()).toMatchObject({id:2,result:'0x1234'});
});
it('does not dispatch a canceled queued request',async()=>{
 const actual=vi.fn(async(_url,init)=>response(respond(req(init)))) as unknown as typeof fetch;
 const batch=makeReadOnlyBatchFetch(actual),controller=new AbortController();
 const assertion=expect(send(batch,code(1),controller.signal)).rejects.toMatchObject({name:'AbortError'});controller.abort();await assertion;
 await new Promise(r=>setTimeout(r,15));expect(actual).not.toHaveBeenCalled();
});
it.each(['http429','rpc32005'])('keeps bounded %s failover at the exact pinned block and verifies fallback chain',async mode=>{
 const actual=vi.fn(async(endpoint,init)=>{const q=req(init);
  if(!Array.isArray(q))return response(respond(q));
  if(endpoint===url)return mode==='http429'?response({},429):response(q.map(q=>({jsonrpc:'2.0',id:q.id,error:{code:-32005,message:'rate limit'}})));
  return response(respond(q));
 }) as unknown as typeof fetch;
 const lanes=makeRpcLanes([url,other],11155111,actual);
 const reads=[{method:'eth_getCode',params:[`0x${'1'.repeat(40)}`,'0x64']},{method:'eth_getBlockByNumber',params:['0x64',false]}];
 const result=await Promise.all(reads.map(q=>lanes.request(q)));expect(result[0]).toBe('0x1234');
 const calls=vi.mocked(actual).mock.calls;expect(calls.filter(([endpoint,init])=>endpoint===url&&Array.isArray(req(init)))).toHaveLength(1);
 expect(calls.some(([endpoint,init])=>endpoint===other&&!Array.isArray(req(init))&&(req(init) as Q).method==='eth_chainId')).toBe(true);
 for(const [,init]of calls)for(const q of Array.isArray(req(init))?req(init) as Q[]:[req(init) as Q])if(q.method!=='eth_chainId')expect(q.params!.includes('0x64')).toBe(true);
});
it('a partial nonretryable member failure remains fail-closed and never retries a contract revert',async()=>{
 const actual=vi.fn(async(_url,init)=>{const q=req(init);if(!Array.isArray(q))return response(respond(q));return response(q.map(q=>q.method==='eth_getCode'?{jsonrpc:'2.0',id:q.id,error:{code:3,message:'execution reverted'}}:{jsonrpc:'2.0',id:q.id,result:{hash:'0xabc',number:'0x64'}}));}) as unknown as typeof fetch;
 const lanes=makeRpcLanes([url,other],11155111,actual);
 await expect(Promise.all([lanes.request({method:'eth_getCode',params:[`0x${'1'.repeat(40)}`,'0x64']}),lanes.request({method:'eth_getBlockByNumber',params:['0x64',false]})])).rejects.toMatchObject({code:3});
 expect(actual).toHaveBeenCalledTimes(2);
});
it('pool deadlines abort stalled batch reads without unbounded retry',async()=>{
 vi.useFakeTimers();
 const actual=vi.fn(async(_url,init)=>{const q=req(init);if(!Array.isArray(q))return response(respond(q));return new Promise<Response>((_r,j)=>{init!.signal!.addEventListener('abort',()=>j(new DOMException('aborted','AbortError')));});}) as unknown as typeof fetch;
 const lanes=makeRpcLanes([url,other],11155111,actual,{...RPC_POLICY,timeoutMs:100,deadlineMs:450,cooldownMs:300});
 const assertion=expect(Promise.all([lanes.request({method:'eth_getCode',params:[`0x${'1'.repeat(40)}`,'0x64']}),lanes.request({method:'eth_getBlockByNumber',params:['0x64',false]})])).rejects.toThrow();
 await vi.advanceTimersByTimeAsync(500);await assertion;
 expect(vi.mocked(actual).mock.calls.filter(([,init])=>Array.isArray(req(init))).length).toBeLessThanOrEqual(4);
});
