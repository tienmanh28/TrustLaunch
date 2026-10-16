import {afterEach,expect,it,vi} from 'vitest';
import {makeRpcPool} from './rpcTransport';
const q={method:'eth_getCode',params:['0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318','0xb5c1ce']};
afterEach(()=>vi.unstubAllGlobals());
function setup(primary:string,message:string) {
 const calls:{url:string;method:string}[]=[];
 vi.stubGlobal('fetch',()=>{throw Error('Real network forbidden');});
 const fetcher=(async(url:unknown,init?:RequestInit)=>{
  const req=JSON.parse(String(init?.body));calls.push({url:String(url),method:req.method});
  const response=req.method==='eth_chainId'?{result:'0xaa36a7'}:String(url)===primary?{error:{code:-32005,message}}:{result:'0x1234'};
  return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,...response}),{status:200});
 }) as typeof fetch;
 return {pool:makeRpcPool([primary,'https://fallback.test'],11155111,fetcher),calls};
}
it('endpoint diagnostic text invalid cannot turn a real rate limit into nonretryable failure',async()=>{
 const {pool,calls}=setup('https://rpc.invalid/network','Rate limit exceeded');
 await expect(pool.request(q)).resolves.toBe('0x1234');
 expect(calls.filter(x=>x.url==='https://rpc.invalid/network'&&x.method==='eth_getCode')).toHaveLength(1);
 expect(pool.health()[0].cooldownUntil).toBeGreaterThan(Date.now());
});
it('rate-limit words in endpoint diagnostics cannot reclassify non-rate block-range errors',async()=>{
 const {pool,calls}=setup('https://rate-limit.test','block range limit exceeded');
 await expect(pool.request(q)).resolves.toBe('0x1234');
 expect(calls.filter(x=>x.url==='https://rate-limit.test'&&x.method==='eth_getCode')).toHaveLength(2);
});
it('an actual execution revert stays nonretryable regardless of endpoint rate-limit words',async()=>{
 const {pool,calls}=setup('https://rate-limit.test','execution reverted: rate limit exceeded');
 await expect(pool.request(q)).rejects.toThrow('execution reverted');
 expect(calls).toHaveLength(2);
 expect(calls.every(x=>x.url==='https://rate-limit.test')).toBe(true);
});
