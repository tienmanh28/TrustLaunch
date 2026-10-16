// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {OnchainWalletControl} from './OnchainWalletControl';
import {useReviewerAccount} from '../reviewer/useReviewerAccount';
import {ReviewerInvitations} from '../reviewer/ReviewerInvitations';
import {reviewerFixture} from '../../blockchain/reviewerFixtures.test-support';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {authorizeWalletSession} from '../../blockchain/walletConnectionState';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
const mock=vi.hoisted(()=>({discover:vi.fn()}));
vi.mock('../../blockchain/reviewDiscovery',()=>({discoverInvitations:mock.discover}));
const originalWindow=window,A=reviewerFixture().account,B=`0x${'9'.repeat(40)}`;
let chain:string,account:string,root:Root,provider:any,listeners:Map<string,Set<(v:unknown)=>void>>;
let state:ReturnType<typeof useReviewerAccount>,read:ReturnType<typeof vi.fn>,gateway:ReviewerGateway;
let nextChain:Promise<string>|undefined;
const tick=async(ms=160)=>{await act(async()=>{await vi.advanceTimersByTimeAsync(ms);});};
function Harness(){state=useReviewerAccount(gateway);return <MemoryRouter><OnchainWalletControl/><ReviewerInvitations gateway={gateway} state={state}/></MemoryRouter>;}
async function mount(){await act(async()=>{root.render(<Harness/>);});await tick();}
async function change(event:string,value:unknown){await act(async()=>{for(const f of [...listeners.get(event)??[]])f(value);});await tick();}
function visibleAlert(){return [...document.querySelectorAll('[role="alert"]')].find(el=>!el.closest('details:not([open])'));}
beforeEach(()=>{
 vi.useFakeTimers();vi.stubGlobal('window',new Proxy(originalWindow,{}));authorizeWalletSession();Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
 chain='0x2105';account=A;nextChain=undefined;listeners=new Map();
 provider={isMetaMask:true,request:vi.fn(async({method}:{method:string})=>{if(method==='eth_chainId'){const result=nextChain;nextChain=undefined;return result?await result:chain;}if(method==='eth_accounts')return[account];throw Error('FORBIDDEN MOCK WALLET '+method);}),on:(e:string,f:(v:unknown)=>void)=>{const set=listeners.get(e)??new Set();set.add(f);listeners.set(e,set);},removeListener:(e:string,f:(v:unknown)=>void)=>listeners.get(e)?.delete(f)};
 Object.defineProperty(window,'ethereum',{configurable:true,value:provider});
 read=vi.fn(async(address:string)=>({...reviewerFixture(),account:address}));gateway={config:reviewConfig,readForDisplay:read} as unknown as ReviewerGateway;
 mock.discover.mockReset();mock.discover.mockImplementation(()=>new Promise(()=>{}));
 document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);
});
afterEach(async()=>{await act(async()=>root.unmount());expect([...listeners.values()].every(s=>s.size===0)).toBe(true);expect(provider.request.mock.calls.every(([r]:any)=>['eth_accounts','eth_chainId'].includes(r.method))).toBe(true);vi.useRealTimers();vi.stubGlobal('window',originalWindow);vi.restoreAllMocks();});
it('shows a wrong-network alert without opening wallet status; Base prevents snapshot reads',async()=>{
 await mount();expect(state.wallet?.detectedChainId).toBe(8453);expect(state.snapshot).toBeUndefined();expect(state.blocked).toBe(true);expect(read).not.toHaveBeenCalled();
 expect(visibleAlert()?.textContent).toContain('8453');expect(visibleAlert()?.textContent).toContain('Sepolia');
 expect(document.querySelector('[data-header-popover="wallet-status"]')?.hasAttribute('open')).toBe(false);
});
it('Sepolia→Base→Sepolia clears stale account data and restores fresh reads without permission or signing',async()=>{
 chain='0xaa36a7';await mount();expect(state.snapshot?.account.toLowerCase()).toBe(A);
 chain='0x2105';await change('chainChanged',chain);expect(state.snapshot).toBeUndefined();expect(state.stale).toBe(true);expect(state.blocked).toBe(true);expect(state.wallet?.detectedChainId).toBe(8453);
 expect(visibleAlert()).toBeDefined();
 chain='0xaa36a7';await change('chainChanged',chain);expect(state.snapshot?.account.toLowerCase()).toBe(A);expect(state.blocked).toBe(false);expect(visibleAlert()).toBeUndefined();
 expect(read).toHaveBeenCalledTimes(2);
});
it('account switching clears invitations and late old-account discovery never restores them',async()=>{
 let finish!:(x:unknown)=>void;mock.discover.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 chain='0xaa36a7';await mount();expect(state.snapshot?.account.toLowerCase()).toBe(A);expect(mock.discover).toHaveBeenCalledOnce();
 account=B;await change('accountsChanged',[B]);expect(state.snapshot?.account.toLowerCase()).toBe(B);expect(state.wallet?.account?.toLowerCase()).toBe(B);
 await act(async()=>{finish({cards:[],cursor:{account:A,next:101n,through:100n},complete:true,page:0,total:0});});
 expect(state.snapshot?.account.toLowerCase()).toBe(B);expect(document.querySelector('[aria-label="Việc reviewer cần chú ý"]')).toBeNull();
});
it('a stalled invitation request stops at 30s instead of loading forever',async()=>{
 chain='0xaa36a7';await mount();expect(document.body.textContent).toContain('Đang tải lời mời reviewer');
 await tick(30001);expect(document.body.textContent).not.toContain('Đang tải lời mời reviewer');expect(document.body.textContent).toContain('Đã dừng tải');
});
it('a stalled reviewer read stops at 30s, stays blocked and never requests discovery',async()=>{
 chain='0xaa36a7';read.mockImplementation(()=>new Promise(()=>{}));await mount();expect(state.loading).toBe(true);
 await tick(30001);expect(state.loading).toBe(false);expect(state.blocked).toBe(true);expect(state.error).toContain('Chưa đọc được chain');expect(mock.discover).not.toHaveBeenCalled();
});
it('late Sepolia chain response cannot replace the Base diagnostic after chainChanged',async()=>{
 chain='0xaa36a7';await mount();let finish!:(x:string)=>void;nextChain=new Promise(resolve=>{finish=resolve;});
 let refresh!:Promise<void>;await act(async()=>{refresh=state.refresh();});
 chain='0x2105';await change('chainChanged',chain);await act(async()=>{finish('0xaa36a7');await refresh;});await tick();
 expect(state.wallet?.detectedChainId).toBe(8453);expect(state.snapshot).toBeUndefined();expect(state.blocked).toBe(true);
});
it('labels account reads separately instead of claiming invitation discovery is running',async()=>{
 chain='0xaa36a7';read.mockImplementation(()=>new Promise(()=>{}));await mount();
 expect(state.loading).toBe(true);expect(mock.discover).not.toHaveBeenCalled();
 expect(document.body.textContent).toContain('Đang đọc trạng thái reviewer');
 expect(document.body.textContent).not.toContain('Đang tải lời mời reviewer');
});
it('never offers an inert discovery cancel button while only the account read is pending',async()=>{
 chain='0xaa36a7';read.mockImplementation(()=>new Promise(()=>{}));await mount();
 expect(mock.discover).not.toHaveBeenCalled();expect([...document.querySelectorAll('button')].some(b=>b.textContent==='Dừng tải')).toBe(false);
});
