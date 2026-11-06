import {expect,it,vi} from 'vitest';
import {discoverMetaMask,OwnerWalletSession,type DevelopmentProvider} from './phase5Wallet';
const account='0x1111111111111111111111111111111111111111';
function fixture(patch:{chain?:string;accounts?:unknown}={}){const events=new Map<string,(v:unknown)=>void>(),changed=vi.fn(),request=vi.fn(async({method}:{method:string})=>{if(method==='eth_requestAccounts'||method==='eth_accounts')return patch.accounts??[account];if(method==='eth_chainId')return patch.chain??'0xaa36a7';throw Error('Unexpected wallet method');});const provider:DevelopmentProvider={isMetaMask:true,request,on:(e,fn)=>events.set(e,fn),removeListener:e=>{events.delete(e);}};return {session:new OwnerWalletSession(provider,changed),request,events,changed};}
it('construction never enumerates accounts or prompts wallet',()=>{const f=fixture();expect(f.request).not.toHaveBeenCalled();});
it.each([{explicit:false,origin:'http://127.0.0.1:4337'},{explicit:true,origin:'https://trustlaunch.pages.dev'}])('only explicit local connect permitted',async x=>{const f=fixture();await expect(f.session.connect(x.explicit,x.origin)).rejects.toThrow();expect(f.request).not.toHaveBeenCalled();});
it('MetaMask connection discloses public account only and never signs or switches chain',async()=>{const f=fixture(),r=await f.session.connect(true,'http://127.0.0.1:4337');expect(r.accounts).toEqual([account]);expect(r.signingAllowed).toBe(false);expect(f.request.mock.calls.map(x=>x[0].method)).toEqual(['eth_requestAccounts','eth_accounts','eth_chainId']);await expect(f.session.check(account,r.revision)).resolves.toEqual({signingAllowed:false});});
it.each([{chain:'0x1'},{chain:'0x7a69'},{accounts:[]},{accounts:['bad']}])('wrong chain/account rejects with no automatic repair',async patch=>{const f=fixture(patch);await expect(f.session.connect(true,'http://127.0.0.1:4337')).rejects.toThrow();expect(f.session.valid).toBe(false);});
it.each(['accountsChanged','chainChanged','disconnect'])('event %s invalidates all previews without reconnect',async event=>{const f=fixture(),r=await f.session.connect(true,'http://127.0.0.1:4337'),count=f.request.mock.calls.length;f.events.get(event)!('changed');await expect(f.session.check(account,r.revision)).rejects.toThrow();expect(f.request).toHaveBeenCalledTimes(count);});
it('concurrent connect does not issue duplicate prompts',async()=>{let resolve!:()=>void;const wait=new Promise<void>(r=>resolve=r),request=vi.fn(async({method}:{method:string})=>{if(method==='eth_requestAccounts')await wait;return method==='eth_chainId'?'0xaa36a7':[account];});const s=new OwnerWalletSession({isMetaMask:true,request});const first=s.connect(true,'http://127.0.0.1:4337');await expect(s.connect(true,'http://127.0.0.1:4337')).rejects.toThrow(/pending/);resolve();await first;expect(request.mock.calls.filter(x=>x[0].method==='eth_requestAccounts')).toHaveLength(1);});
it('unapproved provider cannot be a silent fallback',async()=>{const request=vi.fn();await expect(new OwnerWalletSession({request}).connect(true,'http://127.0.0.1:4337')).rejects.toThrow();expect(request).not.toHaveBeenCalled();});
it('EIP-6963 discovery is passive, filters providers, deduplicates and removes its listener',()=>{
 const target=new EventTarget() as Window,changed=vi.fn(),request=vi.fn(),provider={isMetaMask:true,request};
 const discovery=discoverMetaMask(target,changed);
 target.addEventListener('eip6963:requestProvider',()=>{for(const [rdns,p]of [['io.metamask',provider],['other.wallet',provider],['io.metamask',{request}]]as const)target.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{rdns},provider:p}}));});
 discovery.refresh();discovery.refresh();expect(discovery.choices).toEqual([{provider,label:'MetaMask (EIP-6963)'}]);expect(request).not.toHaveBeenCalled();expect(changed).toHaveBeenCalledTimes(1);
 discovery.dispose();target.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{rdns:'io.metamask'},provider:{isMetaMask:true,request}}}));expect(discovery.choices).toHaveLength(1);
});
it('legacy multi-provider discovery never selects another wallet or requests accounts',()=>{
 const request=vi.fn(),meta={isMetaMask:true,request},target=Object.assign(new EventTarget(),{ethereum:{request,providers:[{request},meta,meta]}}) as unknown as Window;
 const discovery=discoverMetaMask(target,()=>{});discovery.refresh();expect(discovery.choices.map(c=>c.provider)).toEqual([meta]);expect(request).not.toHaveBeenCalled();
});
it('Owner rejection is not retried and the next explicit click may reconnect',async()=>{
 const f=fixture();f.request.mockRejectedValueOnce(Object.assign(Error('Rejected'),{code:4001}));await expect(f.session.connect(true,'http://127.0.0.1:4337')).rejects.toMatchObject({code:4001});expect(f.session.valid).toBe(false);expect(f.request).toHaveBeenCalledTimes(1);await f.session.connect(true,'http://127.0.0.1:4337');expect(f.session.valid).toBe(true);
});
