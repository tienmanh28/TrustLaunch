// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, expect, it, vi} from 'vitest';
import {OnchainWalletControl} from './OnchainWalletControl';
it('subscribes before an identity read and discards an accountsChanged result captured for the previous account',async()=>{
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
 const first=`0x${'a'.repeat(40)}`,second=`0x${'b'.repeat(40)}`;
 let current=first,resolve!:(value:string[])=>void,reads=0;
 const listeners=new Map<string,Set<(value:unknown)=>void>>();
 const provider={isMetaMask:true,request:vi.fn(async({method}:{method:string})=>{
   if(method==='eth_chainId')return '0xaa36a7';
   if(method==='eth_accounts'){if(++reads===1)return new Promise<string[]>(done=>{resolve=done;});return[current];}
   throw Error(method);
 }),on:(event:string,fn:(value:unknown)=>void)=>{const set=listeners.get(event)??new Set();set.add(fn);listeners.set(event,set);},removeListener:(event:string,fn:(value:unknown)=>void)=>listeners.get(event)?.delete(fn)};
 Object.defineProperty(window,'ethereum',{configurable:true,value:provider});
 document.body.innerHTML='<div id="root"></div>';const root=createRoot(document.getElementById('root')!);
 try {
  await act(async()=>{root.render(<OnchainWalletControl/>);await new Promise(r=>setTimeout(r,120));});
  // Effects start at act commit; allow EIP-6963's 80ms selection to settle.
  await act(async()=>{await new Promise(r=>setTimeout(r,120));});
  await act(async()=>{current=second;for(const fn of listeners.get('accountsChanged')??[])fn([second]);resolve([first]);await new Promise(r=>setTimeout(r,120));});
  await act(async()=>{await new Promise(r=>setTimeout(r,120));});
  expect(document.querySelector('.topbar-wallet')?.textContent?.toLowerCase()).toContain('0xbbbb');
  expect([...listeners.values()].every(set=>set.size===1)).toBe(true);
 } finally {await act(async()=>root.unmount());}
 expect([...listeners.values()].every(set=>set.size===0)).toBe(true);
});
afterEach(()=>{vi.restoreAllMocks();});
