// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ReviewerHistoryPanel} from './ReviewerHistoryPanel';
import {HistoryUnavailable,readProjectFinancialHistory} from '../../blockchain/canonicalFinancialHistory';
import {historyLog,creator,project,escrow} from '../../blockchain/reviewerHistory.test-support';
vi.mock('../../blockchain/canonicalFinancialHistory', async original => ({...await original<typeof import('../../blockchain/canonicalFinancialHistory')>(),readProjectFinancialHistory:vi.fn()}));
import {projectReviewerHistory,type ReviewerHistorySnapshot} from '../../blockchain/reviewerHistory';
import {historyFlow,historyIdentity,reviewer,address,digest} from '../../blockchain/reviewerHistory.test-support';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
import type {ReviewerHistoryRead} from '../../blockchain/reviewerHistoryGateway';
let root:Root,container:HTMLDivElement;
const gateway={} as ReviewerGateway;
const snapshot:ReviewerHistorySnapshot={schemaVersion:1,identity:historyIdentity,throughBlock:'4',throughBlockHash:digest(4),finality:'finalized',logs:historyFlow(),blockHashes:{}};
const data:ReviewerHistoryRead={snapshot,entries:projectReviewerHistory(historyIdentity,historyFlow())};
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());container.remove();vi.restoreAllMocks();});
const mount=async(account=reviewer,load=vi.fn().mockResolvedValue(data))=>{await act(async()=>{root.render(<MemoryRouter><ReviewerHistoryPanel account={account} gateway={gateway} load={load}/></MemoryRouter>);});return load;};
it('renders ordered attributed history with exact amounts and transaction references',async()=>{await mount();const rows=[...container.querySelectorAll('li')];expect(rows).toHaveLength(7);expect(rows[0].textContent).toContain('Stake đã nạp');expect(rows[2].textContent).toContain('Khóa stake');expect(rows.at(-1)?.textContent).toContain('10 mUSDC');expect(container.textContent).toContain('Milestone 1 (ID 0) · Lần 1');expect(container.querySelectorAll('a[href*="/tx/"]')).toHaveLength(7);expect(container.textContent).toContain('Sự kiện sau mốc này chưa có');});
it('empty state is scoped to account and indexed cutoff',async()=>{await mount(address(99));expect(container.querySelectorAll('li')).toHaveLength(0);expect(container.textContent).toContain('Không có sự kiện của ví này');});
it('loading and failure remain explicit without fabricated totals',async()=>{let reject!:(e:Error)=>void;const load=vi.fn(()=>new Promise<ReviewerHistoryRead>((_,r)=>{reject=r;}));await mount(reviewer,load);expect(container.textContent).toContain('Đang tải');await act(async()=>reject(new Error('offline')));expect(container.querySelector('[role="alert"]')).not.toBeNull();expect(container.querySelectorAll('li')).toHaveLength(0);expect(container.textContent).not.toContain('reward ghi nhận 0');});
it('full unmount/reload reconstructs same history from source, not transient transactions',async()=>{const load=await mount();const ids=[...container.querySelectorAll('li')].map(e=>e.getAttribute('data-event-id'));await act(async()=>root.unmount());root=createRoot(container);await mount(reviewer,load);expect(load).toHaveBeenCalledTimes(2);expect([...container.querySelectorAll('li')].map(e=>e.getAttribute('data-event-id'))).toEqual(ids);});
it('account change and late previous request never leak reviewer A history into B',async()=>{let resolve!:(v:ReviewerHistoryRead)=>void;const load=vi.fn().mockImplementationOnce(()=>new Promise<ReviewerHistoryRead>(r=>{resolve=r;})).mockResolvedValue(data);await mount(reviewer,load);await mount(address(99),load);await act(async()=>resolve(data));expect(container.querySelectorAll('li')).toHaveLength(0);expect(container.textContent).not.toContain('Milestone 1 (ID 0)');});
it('successful A history disappears immediately when changing to B',async()=>{const load=await mount();await mount(address(99),load);expect(container.querySelectorAll('li')).toHaveLength(0);});
it('no connection has no fabricated history or source requests',async()=>{const load=vi.fn();await act(async()=>root.render(<MemoryRouter><ReviewerHistoryPanel gateway={gateway} load={load}/></MemoryRouter>));expect(load).not.toHaveBeenCalled();expect(container.textContent).toContain('Kết nối ví');});
it('duplicate raw events produce one rendered item per canonical event',async()=>{const reconstructed={...data,entries:projectReviewerHistory(historyIdentity,[...historyFlow(),...historyFlow()])};await mount(reviewer,vi.fn().mockResolvedValue(reconstructed));const ids=[...container.querySelectorAll('li')].map(e=>e.getAttribute('data-event-id'));expect(ids).toHaveLength(7);expect(new Set(ids).size).toBe(7);});
it('timeout distinguishes zero reviewer reward from returned project reservation',async()=>{const logs=historyFlow(undefined,undefined,0n,1,reviewer,4);await mount(reviewer,vi.fn().mockResolvedValue({...data,entries:projectReviewerHistory(historyIdentity,logs)}));expect(container.textContent).toContain('Khoản bù được ghi có cho Creator');expect(container.textContent).toContain(creator);expect(container.textContent).toContain('Không có thưởng cho reviewer');expect(container.textContent).toContain('hoàn 10 mUSDC về ngân sách dự án');expect(container.textContent).not.toContain('Reward được ghi nhận');});

it('wallet-global claim displays an honest wallet label and no project link',async()=>{
 const entries=projectReviewerHistory(historyIdentity,[...historyFlow(),historyLog('RewardPaid',{assignedReviewer:reviewer,amount:10_000_000n},5,0)]);
 await mount(reviewer,vi.fn().mockResolvedValue({...data,entries}));
 const row=[...container.querySelectorAll('li')].find(e=>e.textContent?.includes('Phần thưởng đã nhận vào ví'))!;
 expect(row.textContent).toContain('Toàn ví');expect(row.textContent).toContain('10 mUSDC');expect(row.querySelector('a[href^="/sepolia/projects/"]')).toBeNull();
});
it('project switch hides previous history and ignores a late old-project response',async()=>{
 let resolve!:(v:ReviewerHistoryRead)=>void;
 vi.mocked(readProjectFinancialHistory).mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValue({...data,entries:[]});
 const render=async(id:typeof project)=>{await act(async()=>root.render(<MemoryRouter><ReviewerHistoryPanel projectId={id} escrow={escrow} gateway={gateway}/></MemoryRouter>));};
 await render(project);await render(digest(99));await act(async()=>resolve(data));
 expect(container.querySelectorAll('li')).toHaveLength(0);expect(container.textContent).not.toContain('Milestone 1 (ID 0)');
 expect(container.textContent).toContain('tính theo cả ví');
});
it.each(['Dự án chưa đăng ký reviewer.','Phạm vi quá dài.'])('a normal state is a neutral note, not an alarm: %s',async reason=>{
 await mount(reviewer,vi.fn().mockRejectedValue(new HistoryUnavailable(reason)));
 expect(container.querySelector('[role="alert"]')).toBeNull();expect(container.querySelector('[role="status"]')?.textContent).toContain(reason);expect(container.querySelectorAll('li')).toHaveLength(0);
});
