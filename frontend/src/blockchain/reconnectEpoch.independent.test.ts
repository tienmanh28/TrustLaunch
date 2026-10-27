import {afterEach,expect,it,vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {reconnectWallet} from './walletReconnect';
import {authorizeWalletSession,disconnectWalletSession,locallyDisconnected,walletRequestPending} from './walletConnectionState';
const address='0x1111111111111111111111111111111111111111';
function setup(){
 let resolve!:(v:unknown)=>void;
 const request=vi.fn(async({method}:{method:string})=>{
  if(method==='eth_requestAccounts')return await new Promise(r=>{resolve=r;});
  if(method==='eth_chainId')return '0xaa36a7';
  if(method==='eth_accounts')return [address];
  throw Error('No financial or network methods allowed');
 });
 const selected={provider:{request} as unknown as EIP1193Provider,label:'Fake MetaMask',source:'eip6963' as const,isMetaMask:true,candidateCount:1};
 return {selected,request,resolve:(v:unknown)=>resolve(v)};
}
afterEach(()=>{authorizeWalletSession();vi.useRealTimers();});
it('explicit disconnect while account permission is pending cannot be undone by its late resolution',async()=>{
 const {selected,request,resolve}=setup();authorizeWalletSession();
 const pending=reconnectWallet(async()=>selected,11155111);const result=pending.catch(e=>e);
 await vi.waitFor(()=>expect(request).toHaveBeenCalledTimes(1));
 disconnectWalletSession();resolve([address]);
 const error=await result;expect(error).toBeInstanceOf(Error);expect(locallyDisconnected).toBe(true);expect(walletRequestPending).toBe(false);
 expect(request).toHaveBeenCalledTimes(1);
});
it.each([{accounts:[]},{accounts:['bad-address']}])('invalid permission response case %# cannot reauthorize a disconnected site',async ({accounts})=>{
 const {selected,request,resolve}=setup();disconnectWalletSession();
 const result=reconnectWallet(async()=>selected,11155111).catch(e=>e);
 await vi.waitFor(()=>expect(request).toHaveBeenCalledTimes(1));resolve(accounts);
 expect(await result).toBeInstanceOf(Error);expect(locallyDisconnected).toBe(true);expect(walletRequestPending).toBe(false);
});
it('disconnect during provider discovery prevents the pending connection permission dispatch',async()=>{
 const {selected,request}=setup();let found!:(v:typeof selected)=>void;
 request.mockImplementation(async({method})=>method==='eth_chainId'?'0xaa36a7':[address]);
 const result=reconnectWallet(()=>new Promise(r=>{found=r;}),11155111).catch(e=>e);
 disconnectWalletSession();found(selected);await result;
 expect(request).not.toHaveBeenCalled();expect(locallyDisconnected).toBe(true);expect(walletRequestPending).toBe(false);
});
it('timeout followed by disconnect preserves revocation when the existing request later resolves',async()=>{
 vi.useFakeTimers();const {selected,request,resolve}=setup();authorizeWalletSession();
 const result=reconnectWallet(async()=>selected,11155111).catch(e=>e);await vi.advanceTimersByTimeAsync(120000);
 expect(await result).toBeInstanceOf(Error);expect(walletRequestPending).toBe(true);
 disconnectWalletSession();resolve([address]);await vi.advanceTimersByTimeAsync(1);
 expect(locallyDisconnected).toBe(true);expect(walletRequestPending).toBe(false);expect(request).toHaveBeenCalledTimes(1);
});
