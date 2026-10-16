import {afterEach,expect,it,vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {inspectProvider,selectWalletProvider,sessionWalletTransport,watchProviderChanges} from './walletProvider';
function setup(){
 const listeners=new Map<string,Set<(x:unknown)=>void>>();
 const account='0x1111111111111111111111111111111111111111';
 const request=vi.fn(async({method}:{method:string})=>{if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_accounts')return [account];throw Error('Fake provider writes forbidden');});
 const p={isMetaMask:true,request,on:(n:string,f:(x:unknown)=>void)=>{const s=listeners.get(n)??new Set();s.add(f);listeners.set(n,s);},removeListener:(n:string,f:(x:unknown)=>void)=>listeners.get(n)?.delete(f)};
 vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:p}));
 const emit=(n:string,x:unknown)=>{for(const f of listeners.get(n)??[])f(x);};
 return {p:p as unknown as EIP1193Provider,request,listeners,emit};
}
afterEach(()=>vi.unstubAllGlobals());
it('independent leases with the same callback share native listeners and clean up once',async()=>{
 const {p,listeners,emit}=setup();await selectWalletProvider(11155111);
 const refresh=vi.fn(),a=watchProviderChanges(p,refresh),b=watchProviderChanges(p,refresh);
 expect(listeners.get('chainChanged')?.size).toBe(1);a();a();emit('chainChanged','0x1');
 expect(refresh).toHaveBeenCalledTimes(1);b();
 expect([...listeners.values()].every(s=>s.size===0)).toBe(true);
});
it.each(['accountsChanged','chainChanged','disconnect'] as const)('%s rejects a delayed identity read and stale unsigned dispatch',async event=>{
 const {p,request,emit}=setup(),selected=await selectWalletProvider(11155111);
 const stop=watchProviderChanges(p,()=>{});
 let release!:(v:string[])=>void;
 request.mockImplementation(async({method})=>method==='eth_accounts'?await new Promise<string[]>(r=>{release=r;}):'0xaa36a7');
 const transport=sessionWalletTransport(p,()=>true)({} as never);
 const reading=inspectProvider(selected,11155111);const outcome=expect(reading).rejects.toThrow(/Provider\/phiên/);
 await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
 emit(event,event==='accountsChanged'?['0x2222222222222222222222222222222222222222']:event==='chainChanged'?'0x1':{code:4900});
 release(['0x1111111111111111111111111111111111111111']);await outcome;
 await expect(transport.request({method:'eth_sendTransaction',params:[]})).rejects.toThrow(/đổi phiên/);
 expect(request.mock.calls.every(([q])=>['eth_chainId','eth_accounts'].includes(q.method))).toBe(true);stop();
});
