import {afterEach,describe,expect,it,vi} from 'vitest';
import {makeRpcLanes,makeRpcPool} from './rpcTransport';
const endpoints=['https://primary.test','https://secondary.test'];
const pinned={method:'eth_getCode',params:['0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318','0xb5bb37']};
const body=(init?:RequestInit)=>JSON.parse(String(init?.body));
const reply=(request:{id:number},result:unknown)=>new Response(JSON.stringify({jsonrpc:'2.0',id:request.id,result}));
afterEach(()=>vi.useRealTimers());
describe('HTTP429 rate-limit delta',()=>{
 it('replays the observed pinned429 once, then verifies fallback and preserves exact params',async()=>{
  const fetcher=vi.fn(async(url,init)=>{const q=body(init);if(q.method==='eth_chainId')return reply(q,'0xaa36a7');return url===endpoints[0]?new Response('',{status:429}):reply(q,'0x1234');}) as unknown as typeof fetch;
  const pool=makeRpcPool(endpoints,11155111,fetcher);
  await expect(Promise.all([pool.request(pinned),pool.request(pinned)])).resolves.toEqual(['0x1234','0x1234']);
  const calls=(fetcher as ReturnType<typeof vi.fn>).mock.calls.map(([url,init])=>({url,q:body(init)}));
  expect(calls.map(c=>[c.url,c.q.method])).toEqual([[endpoints[0],'eth_chainId'],[endpoints[0],'eth_getCode'],[endpoints[1],'eth_chainId'],[endpoints[1],'eth_getCode']]);
  expect(calls.filter(c=>c.q.method==='eth_getCode').map(c=>c.q.params)).toEqual([pinned.params,pinned.params]);
  expect(pool.health()[0].cooldownUntil).toBeGreaterThan(Date.now());
 });
 it('fails closed when fallback is the wrong chain and never sends it application calldata',async()=>{
  const fetcher=vi.fn(async(url,init)=>{const q=body(init);return url===endpoints[0]?new Response('',{status:429}):reply(q,'0x1');}) as unknown as typeof fetch;
  await expect(makeRpcPool(endpoints,11155111,fetcher).request(pinned)).rejects.toThrow('chain ID mismatch');
  expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.every(([,init])=>body(init).method==='eth_chainId')).toBe(true);
 });
 it('keeps the existing30s cooldown and re-verifies recovered primary; no sleep or request before it',async()=>{
  vi.useFakeTimers();let limited=true;
  const fetcher=vi.fn(async(url,init)=>{const q=body(init);if(q.method==='eth_chainId')return reply(q,'0xaa36a7');return url===endpoints[0]&&limited?new Response('',{status:429}):reply(q,'0x1234');}) as unknown as typeof fetch;
  const pool=makeRpcPool(endpoints,11155111,fetcher);await pool.request(pinned);limited=false;
  await vi.advanceTimersByTimeAsync(29_999);await pool.request(pinned);
  expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.filter(([url])=>url===endpoints[0])).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(2);await pool.request(pinned);
  const calls=(fetcher as ReturnType<typeof vi.fn>).mock.calls;expect(calls.slice(-2).map(([url,init])=>[url,body(init).method])).toEqual([[endpoints[0],'eth_chainId'],[endpoints[0],'eth_getCode']]);
 });
 it('fails with one429 per provider, retains consumed read failures and sends nothing while both cool',async()=>{
  const fetcher=vi.fn(async()=>new Response('',{status:429})) as unknown as typeof fetch;
  const pool=makeRpcPool(endpoints,11155111,fetcher);await expect(pool.request(pinned)).rejects.toThrow('RPC HTTP 429');
  expect(fetcher).toHaveBeenCalledTimes(2);expect(pool.health().every(p=>p.cooldownUntil>Date.now())).toBe(true);
  await expect(pool.request(pinned)).rejects.toThrow('providers cooling down');expect(fetcher).toHaveBeenCalledTimes(2);
 });
 it('one pinned batch429 fails over as a whole with matched IDs and verified same-block responses',async()=>{
  const fetcher=vi.fn(async(url,init)=>{const q=body(init);if(!Array.isArray(q))return reply(q,q.method==='eth_chainId'?'0xaa36a7':'0x1234');if(url===endpoints[0])return new Response('',{status:429});return new Response(JSON.stringify(q.map(item=>({jsonrpc:'2.0',id:item.id,result:item.method==='eth_call'?'0x99':'0x1234'})).reverse()));}) as unknown as typeof fetch;
  const lanes=makeRpcLanes(endpoints,11155111,fetcher),multicall={method:'eth_call',params:[{to:'0xca11bde05977b3631167028862be2a173976ca11',data:'0x82ad56cb00000000'},'0xb5bb37']};
  await expect(Promise.all([lanes.request(pinned),lanes.request(multicall)])).resolves.toEqual(['0x1234','0x99']);
  const calls=(fetcher as ReturnType<typeof vi.fn>).mock.calls.map(([url,init])=>({url,q:body(init)})),batches=calls.filter(c=>Array.isArray(c.q));
  expect(batches.map(c=>c.url)).toEqual(endpoints);for(const c of batches)expect(c.q.map((r:{params:unknown})=>r.params)).toEqual([pinned.params,multicall.params]);
  expect(calls.filter(c=>c.url===endpoints[1]&&!Array.isArray(c.q)).map(c=>c.q.method)).toEqual(['eth_chainId']);
  expect(lanes.history.health().every(p=>p.cooldownUntil===0)).toBe(true);
 });
});
