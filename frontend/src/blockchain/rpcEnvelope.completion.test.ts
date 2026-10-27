import {expect,it} from 'vitest';
import {makeRpcPool} from './rpcTransport';
const query={method:'eth_getCode',params:['0x1111111111111111111111111111111111111111','0x123']};
function setup(mutate:(body:Record<string,unknown>)=>unknown,chain=false){
 const calls:string[]=[];
 const fetcher=(async(_url:unknown,init?:RequestInit)=>{
  const q=JSON.parse(String(init?.body));calls.push(q.method);
  const body={jsonrpc:'2.0',id:q.id,result:q.method==='eth_chainId'?'0xaa36a7':'0x1234'};
  return new Response(JSON.stringify((q.method==='eth_chainId')===chain?mutate(body):body));
 }) as typeof fetch;
 return {calls,pool:makeRpcPool(['https://fake.test'],11155111,fetcher,{timeoutMs:200,deadlineMs:1000,attemptsPerProvider:1,cooldownMs:30000})};
}
it.each(['wrong','missing','string'] as const)('rejects %s single-response ID',async kind=>{
 const {pool}=setup(b=>{if(kind==='missing')delete b.id;else b.id=kind==='wrong'?999:String(b.id);return b;});
 await expect(pool.request(query)).rejects.toThrow('Malformed RPC response');
});
it('does not accept a wrong-ID chain verification or issue calldata after it',async()=>{
 const {pool,calls}=setup(b=>({...b,id:999}),true);
 await expect(pool.request(query)).rejects.toThrow('Malformed RPC response');
 expect(calls).toEqual(['eth_chainId']);
});
it.each([null,{code:'-32005',message:'Rate limit exceeded'},{code:-32005,message:4}])('rejects malformed error envelope %j',async error=>{
 const {pool}=setup(b=>({jsonrpc:b.jsonrpc,id:b.id,error}));
 await expect(pool.request(query)).rejects.toThrow('Malformed RPC response');
});
it('rejects result/error ambiguity before treating it as a contract revert',async()=>{
 const {pool}=setup(b=>({...b,error:{code:3,message:'execution reverted'}}));
 await expect(pool.request(query)).rejects.toThrow('Malformed RPC response');
});
it('keeps a valid null receipt result distinct from malformed data',async()=>{
 const {pool}=setup(b=>({...b,result:null}));
 await expect(pool.request({method:'eth_getTransactionReceipt',params:['0x01']})).resolves.toBeNull();
});
