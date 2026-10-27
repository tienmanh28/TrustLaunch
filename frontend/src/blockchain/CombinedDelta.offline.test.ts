// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {makeRpcPool} from './rpcTransport';
import {selectWalletProvider,sessionWalletTransport,watchProviderChanges} from './walletProvider';

it('JSON-rate fallback preserves pinned reads while shared account invalidation blocks unsigned fake dispatch and retains provider',async()=>{
 const endpoints=['https://primary.test','https://fallback.test'];
 const calls:{url:string;method:string;params?:unknown}[]=[];
 const listeners=new Map<string,(value:unknown)=>void>();
 const first={isMetaMask:true,request:vi.fn(async({method}:{method:string})=>{
  if(method==='eth_chainId')return '0xaa36a7';
  if(method==='eth_accounts')return ['0x'+'a'.repeat(40)];
  throw Error('No wallet write or permission allowed');
 }),on:(name:string,fn:(value:unknown)=>void)=>listeners.set(name,fn),removeListener:(name:string)=>listeners.delete(name)};
 const second={isMetaMask:true,request:vi.fn(async()=>{throw Error('Other provider must not be read');})};
 const browser=Object.assign(new EventTarget(),{ethereum:{providers:[first,second]}});
 vi.stubGlobal('window',browser);
 const forbidden=vi.fn(async()=>{throw Error('Real network forbidden');});vi.stubGlobal('fetch',forbidden);
 let ready!:()=>void,release!:()=>void;
 const fallbackReached=new Promise<void>(resolve=>{ready=resolve;});
 const released=new Promise<void>(resolve=>{release=resolve;});
 const fetcher=(async(url:unknown,init?:RequestInit)=>{
  const q=JSON.parse(String(init?.body));calls.push({url:String(url),method:q.method,params:q.params});
  let body:unknown;
  if(q.method==='eth_chainId')body={jsonrpc:'2.0',id:q.id,result:'0xaa36a7'};
  else if(String(url)===endpoints[0])body={jsonrpc:'2.0',id:q.id,error:{code:-32005,message:'Rate limit exceeded'}};
  else {ready();await released;body={jsonrpc:'2.0',id:q.id,result:'0x1234'};}
  return new Response(JSON.stringify(body),{status:200});
 }) as typeof fetch;
 let stop:(()=>void)|undefined;
 try {
  const selected=await selectWalletProvider(11155111);expect(selected.provider).toBe(first);
  stop=watchProviderChanges(first as unknown as EIP1193Provider,()=>{});
  const wallet=sessionWalletTransport(first as unknown as EIP1193Provider,()=>true)({} as never);
  const pool=makeRpcPool(endpoints,11155111,fetcher);
  const pinned={method:'eth_getCode',params:['0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318','0xb5c1ce']};
  const reading=pool.request(pinned);await fallbackReached;
  listeners.get('accountsChanged')!(['0x'+'b'.repeat(40)]);
  browser.ethereum.providers=[second,first];
  expect((await selectWalletProvider(11155111)).provider).toBe(first);
  await expect(wallet.request({method:'eth_sendTransaction',params:[]})).rejects.toThrow(/đổi phiên/);
  release();await expect(reading).resolves.toBe('0x1234');
  expect(calls.filter(q=>q.url===endpoints[0]&&q.method==='eth_getCode')).toHaveLength(1);
  expect(calls.filter(q=>q.url===endpoints[1]).map(q=>q.method)).toEqual(['eth_chainId','eth_getCode']);
  expect(calls.filter(q=>q.method==='eth_getCode').every(q=>JSON.stringify(q.params)===JSON.stringify(pinned.params))).toBe(true);
  expect(first.request.mock.calls.every(([q])=>['eth_chainId','eth_accounts'].includes(q.method))).toBe(true);
  expect(second.request).not.toHaveBeenCalled();expect(forbidden).not.toHaveBeenCalled();
 } finally {release();stop?.();vi.unstubAllGlobals();}
 expect(listeners.size).toBe(0);
});
