// @vitest-environment happy-dom
// Actual hook + invitation component + discovery lifecycle, synthetic RPC only.
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {ReviewerInvitations} from './ReviewerInvitations';
import {useReviewerAccount} from './useReviewerAccount';
import {reviewerFixture} from '../../blockchain/reviewerFixtures.test-support';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {authorizeWalletSession} from '../../blockchain/walletConnectionState';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
const m=vi.hoisted(()=>({history:vi.fn(),project:vi.fn()}));
vi.mock('../../blockchain/reviewerHistoryGateway',()=>({readReviewerHistory:m.history}));
vi.mock('../../blockchain/reviewGateway',()=>({readProjectReview:m.project}));
const originalWindow=window,A=reviewerFixture().account,B=`0x${'9'.repeat(40)}`;
let root:Root,account:string,state:ReturnType<typeof useReviewerAccount>,listeners:Map<string,Set<(v:unknown)=>void>>;
let gateway:ReviewerGateway,read:ReturnType<typeof vi.fn>,logs:ReturnType<typeof vi.fn>,provider:any;
const tick=async(ms=150)=>{await act(async()=>{await vi.advanceTimersByTimeAsync(ms);});};
function Harness(){state=useReviewerAccount(gateway);return <MemoryRouter><ReviewerInvitations gateway={gateway} state={state}/>{state.error&&<p role="alert">{state.error}</p>}</MemoryRouter>;}
async function mount(){await act(async()=>root.render(<Harness/>));await tick();}
const body=()=>document.body.textContent??'';
async function cancel(){await act(async()=>{[...document.querySelectorAll('button')].find(b=>b.textContent==='Dừng tải')!.click();});await tick();}
beforeEach(()=>{
 vi.useFakeTimers();vi.stubGlobal('window',new Proxy(originalWindow,{}));authorizeWalletSession();Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});account=A;listeners=new Map();
 provider={isMetaMask:true,request:vi.fn(async({method}:{method:string})=>{if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_accounts')return[account];throw Error('Forbidden wallet method');}),on:(e:string,f:(v:unknown)=>void)=>{const set=listeners.get(e)??new Set();set.add(f);listeners.set(e,set);},removeListener:(e:string,f:(v:unknown)=>void)=>listeners.get(e)?.delete(f)};
 Object.defineProperty(window,'ethereum',{configurable:true,value:provider});
 read=vi.fn(async(a:string)=>({...reviewerFixture(),account:a,blockNumber:50000n}));logs=vi.fn(async()=>[]);
 gateway={config:reviewConfig,readForDisplay:read,publicClient:{getBlock:vi.fn(async()=>({hash:reviewerFixture().blockHash})),getLogs:logs}} as unknown as ReviewerGateway;
 m.history.mockReset();m.history.mockRejectedValue(Error('No verified prefix fixture'));m.project.mockReset();
 document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);
});
afterEach(async()=>{await act(async()=>root.unmount());expect(provider.request.mock.calls.every(([r]:any)=>['eth_chainId','eth_accounts'].includes(r.method))).toBe(true);expect([...listeners.values()].every(s=>s.size===0)).toBe(true);vi.useRealTimers();vi.stubGlobal('window',originalWindow);vi.restoreAllMocks();});
it('actual bounded pagination advances 20001→40001 and terminates; no indexer is queried',async()=>{
 await mount();expect(logs).toHaveBeenCalledTimes(60);
 expect(logs.mock.calls.some(([r]:any)=>r.fromBlock===20001n)).toBe(true);
 expect(body()).not.toContain('Đang tải lời mời reviewer');expect(body()).toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
 expect(m.history).toHaveBeenCalledOnce();expect(m.project).not.toHaveBeenCalled();
 await tick(1000);expect(logs).toHaveBeenCalledTimes(60);
});
it('a hung recent RPC exits visibly on the UI watchdog and never claims empty completeness',async()=>{
 logs.mockImplementation(()=>new Promise(()=>{}));await mount();expect(body()).toContain('Đang tải lời mời reviewer');
 await tick(30001);expect(body()).not.toContain('Đang tải lời mời reviewer');expect(body()).toContain('Đã dừng tải');expect(body()).not.toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
});
it('a hung static prefix is bounded at 3s; valid empty chain coverage can still complete',async()=>{
 m.history.mockImplementation(()=>new Promise(()=>{}));await mount();expect(body()).toContain('Đang tải lời mời reviewer');
 await tick(3001);expect(body()).not.toContain('Đang tải lời mời reviewer');expect(logs).toHaveBeenCalledTimes(60);
});
it('pruned old logs stop automatic pagination with a partial-coverage warning, not an endless spinner',async()=>{
 logs.mockImplementation(async({fromBlock}:any)=>{if(fromBlock<40001n)throw Error('pruned history unavailable');return[];});
 await mount();expect(body()).not.toContain('Đang tải lời mời reviewer');expect(body()).toContain('Lịch sử lời mời chưa đầy đủ');expect(body()).not.toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
 const calls=logs.mock.calls.length;await tick(1000);expect(logs).toHaveBeenCalledTimes(calls);
});
it('fresh proposal hydration failure is visible and cannot become an empty-success message',async()=>{
 logs.mockResolvedValue([{args:{projectId:`0x${'2'.repeat(64)}`},blockHash:reviewerFixture().blockHash,transactionHash:reviewerFixture().blockHash,logIndex:1,removed:false}]);m.project.mockRejectedValue(Error('Synthetic fresh proposal read failed'));
 await mount();expect(body()).not.toContain('Đang tải lời mời reviewer');expect(body()).toContain('Chưa đọc được lời mời');expect(document.querySelector('[role="alert"]')).not.toBeNull();expect(body()).not.toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
});
it('manual cancellation ends discovery, and an underlying late RPC cannot restore loading or results',async()=>{
 const finish:((x:unknown[])=>void)[]=[];logs.mockImplementation(()=>new Promise(resolve=>finish.push(resolve)));
 await mount();await cancel();expect(body()).toContain('Đã dừng tải');expect(body()).not.toContain('Đang tải lời mời reviewer');
 await act(async()=>{finish.forEach(f=>f([]));});await tick();expect(body()).toContain('Đã dừng tải');expect(body()).not.toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
});
it('account switching aborts old discovery; its late result cannot replace the new account',async()=>{
 const finish:((x:unknown[])=>void)[]=[];logs.mockImplementationOnce(()=>new Promise(resolve=>finish.push(resolve))).mockImplementationOnce(()=>new Promise(resolve=>finish.push(resolve)));
 await mount();account=B;await act(async()=>{for(const f of listeners.get('accountsChanged')??[])f([B]);});await tick();
 expect(state.wallet?.account?.toLowerCase()).toBe(B);expect(body()).toContain('Hiện bạn chưa có nhiệm vụ đánh giá nào');
 await act(async()=>finish.forEach(f=>f([])));await tick();expect(state.wallet?.account?.toLowerCase()).toBe(B);expect(body()).not.toContain('Đang tải lời mời reviewer');
});
