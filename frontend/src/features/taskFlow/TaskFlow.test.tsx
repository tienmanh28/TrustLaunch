// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroAddress, zeroHash} from 'viem';
import {activeReviewFixture, reviewFixture, reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import type {OnchainSnapshot} from '../../blockchain/types';
import {ReviewerInvitations} from '../reviewer/ReviewerInvitations';
import {EvidenceAction} from '../evidence/EvidenceAction';
import {evidenceBackPath} from '../evidence/evidenceViewer';
import {GuidedProject} from '../guided/GuidedProject';
import {getProjectNextAction} from '../guided/model';
import {Breadcrumbs, ContextProjectLink, RouteTaskNavigation} from './TaskContext';
import {ContextualNavigation} from './ContextualBack';
import {ObservedProgress, ProjectContextHeader, observedProgress} from './ProjectContextHeader';
import {projectCrumbs, routeTask, taskOrigin, withTaskOrigin} from './navigation';
const mocks = vi.hoisted(() => ({discover: vi.fn()}));
vi.mock('../../blockchain/reviewDiscovery', () => ({discoverInvitations: mocks.discover}));
let root: Root;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); vi.clearAllMocks(); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount());});
const mount = async (node: React.ReactNode, path = '/') => {await act(async () => root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>));};
const state = (): OnchainSnapshot => {
  const s = reviewFixture();
  return {blockNumber: 100n, blockTimestamp: 1000n, creator: s.creator, reviewer: s.proposal.proposedReviewer, fundingToken: s.creator,
    fundingGoal: 100_000_000n, fundingDeadline: 5000n, reviewPeriod: 172800n, retryPeriod: 172800n, projectState: 1, currentMilestoneId: 0n,
    totalContributed: 100_000_000n, totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n,
    account: s.creator, accountEthBalance: 0n, accountTokenBalance: 0n, accountAllowance: 0n, accountContribution: 0n, accountRefundClaimed: false,
    milestones: [{state: 1, allocation: 100_000_000n, submissionDeadline: 5000n, reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, evidenceHash: zeroHash, criteriaHash: zeroHash, evidenceURI: ''}]};
};
it.each(['reviewer','portfolio','projects'] as const)('preserves %s origin in a local project return', origin => {
  const path = `/sepolia/projects/${reviewFixture().projectId}#review`;
  expect(evidenceBackPath(withTaskOrigin(path, origin))).toBe(path.replace('#', `?from=${origin}#`));
});
it.each(['__proto__','constructor','//evil.example','reviewer&account=creator','Creator',null])('does not trust unsupported navigation origin %s', origin => expect(taskOrigin(origin)).toBeUndefined());
it.each(['https://evil.example','//evil.example','/sepolia/projects/0x00','/sepolia/projects/'+reviewFixture().projectId+'?from=reviewer&account=creator','javascript:alert(1)','/sepolia/reviewer/../../evil'])('rejects unsafe/unknown evidence return %s', path => expect(evidenceBackPath(path)).toBe('/sepolia/projects'));
it('makes breadcrumbs human contextual labels, not raw route segments', async () => {
  await mount(<Breadcrumbs items={projectCrumbs('D2-M', 'reviewer', '1')}/>);
  expect(document.querySelector('nav')?.getAttribute('aria-label')).toBe('Đường dẫn ngữ cảnh');
  expect(document.querySelector('a')?.getAttribute('href')).toBe('/sepolia/reviewer');
  expect(document.querySelector('[aria-current="page"]')?.textContent).toBe('Milestone 1');
});
it.each(['/sepolia/projects','/sepolia/dashboard','/sepolia/reviewer','/sepolia/create','/sepolia','/explore','/dashboard','/create','/activity','/research','/research/case','/projects/demo','/founder/projects/demo','/404'])('provides a truthful route objective for %s', path => expect(routeTask(path)?.objective).toBeTruthy());
it('does not fabricate context for a missing live project or unknown route', () => {expect(routeTask('/sepolia/projects/0x00')).toBeUndefined(); expect(routeTask('/unknown')).toBeUndefined();});
it('demo Creator return points to the project rather than a navigation loop', async () => {
  await mount(<RouteTaskNavigation/>, '/founder/projects/demo');
  const returnLink = [...document.querySelectorAll('a')].find(a => a.textContent === 'Dự án demo');
  expect(returnLink?.getAttribute('href')).toBe('/projects/demo');
});
it('reviewer project links preserve dashboard origin and review anchor', async () => {
  const id = reviewFixture().projectId;
  await mount(<ContextProjectLink to={`/sepolia/projects/${id}#review`}>Mở ngữ cảnh</ContextProjectLink>, '/sepolia/reviewer');
  expect(document.querySelector('a')?.getAttribute('href')).toBe(`/sepolia/projects/${id}?from=reviewer#review`);
});
it('carries dashboard origin through evidence without changing URI/hash', async () => {
  const s = reviewFixture(), uri = 'https://evidence.example/canonical.txt';
  await mount(<EvidenceAction uri={uri} hash={s.proposal.snapshot.evidenceHash} context={{projectId:s.projectId,back:`/sepolia/projects/${s.projectId}#review`}}/>, '/sepolia/reviewer');
  const url = new URL(document.querySelector('a')!.href), params = url.searchParams;
  expect(params.get('origin')).toBe('reviewer'); expect(params.get('uri')).toBe(uri); expect(params.get('hash')).toBe(s.proposal.snapshot.evidenceHash);
  expect(params.get('back')).toBe(`/sepolia/projects/${s.projectId}?from=reviewer#review`);
});
it('shows observed role, network, milestone ID and supplied name without changing snapshot', async () => {
  const s = state(), before = structuredClone(s);
  await mount(<ProjectContextHeader title="D2-M" network="Sepolia" snapshot={s} verified origin="portfolio"/>);
  expect(document.body.textContent).toContain('Creator');expect(document.body.textContent).toContain('1 (ID 0)');expect(document.body.textContent).toContain('Sepolia');
  expect(document.body.textContent).toContain('Đã đọc mới');expect(s).toEqual(before);
  expect(document.querySelector('a')?.getAttribute('href')).toBe('/sepolia/dashboard');
});
it('never presents a stale role or missing snapshot as newly verified', async () => {
  await mount(<ProjectContextHeader title="D2-M" network="Sepolia" snapshot={state()} verified={false}/>);
  expect(document.body.textContent).not.toContain('Đã đọc mới');expect(document.querySelector('.task-context-facts')?.textContent).not.toContain('Creator');
  await mount(<ProjectContextHeader title="D2-M" network="Sepolia" verified={false}/>);
  expect(document.body.textContent).toContain('Đang tải trạng thái');
});
it('does not mistake an assignment still being read for a verified viewer role', async () => {
  const s=state(), review=activeReviewFixture();s.reviewer=zeroAddress;s.account=review.review.assignedReviewer;
  await mount(<ProjectContextHeader title="D2-M" network="Sepolia" snapshot={s} verified/>);
  expect(document.querySelector('.task-context-facts')?.textContent).toContain('Đang xác minh');
  expect(document.querySelector('.task-context-facts')?.textContent).not.toContain('Khách xem');
  await mount(<ProjectContextHeader title="D2-M" network="Sepolia" snapshot={s} verified review={review}/>);
  expect(document.querySelector('.task-context-facts')?.textContent).toContain('Reviewer');
});
it('waiting state has one read-only tracking action without inventing a transaction', async () => {
  const s=state(), onAction=vi.fn();s.projectState=3;
  await mount(<GuidedProject snapshot={s} wallet={s.creator} correctNetwork verified onAction={onAction}/>);
  expect(document.querySelectorAll('.task-primary')).toHaveLength(1);
  expect(document.querySelector('.task-primary')?.getAttribute('href')).toBe('#project-progress');
  expect(document.querySelector('button.task-primary')).toBeNull();expect(onAction).not.toHaveBeenCalled();
});
it.each([2,3])('observed terminal project state %s does not promise future completion steps', async projectState => {
  const s = {...state(), projectState}; await mount(<ObservedProgress snapshot={s}/>);
  expect(document.querySelectorAll('li')).toHaveLength(3);expect(document.querySelector('progress')).toBeNull();
  expect(observedProgress(s)[0].value).toBe(projectState === 2 ? 'Đã mở hoàn tiền' : 'Đã hoàn tất');
});
it('rejection is an observed branch, not a claim of retry entitlement', () => {
  const s = state();s.milestones[0].state=4;s.milestones[0].rejectionCount=1;
  expect(observedProgress(s)[1].value).toBe('Bằng chứng cần sửa');expect(observedProgress(s)[2].value).toBe('1');
  expect(JSON.stringify(observedProgress(s))).not.toContain('retry');
});
it('preserves existing next-action choice, disabled guard and exact callback', async () => {
  const s = state(), onAction = vi.fn(), next = getProjectNextAction(s,s.creator);
  await mount(<GuidedProject snapshot={s} wallet={s.creator} correctNetwork verified={false} onAction={onAction}/>);
  const button = document.querySelector<HTMLButtonElement>('.task-primary')!; expect(button.disabled).toBe(true);button.click();expect(onAction).not.toHaveBeenCalled();
  await mount(<GuidedProject snapshot={s} wallet={s.creator} correctNetwork verified onAction={onAction}/>);
  await act(async () => document.querySelector<HTMLButtonElement>('.task-primary')!.click());expect(onAction).toHaveBeenCalledExactlyOnceWith(next.type);
});
async function invitations(cards: ReturnType<typeof reviewFixture>[], blocked = false, historyDegraded = false) {
  const snapshot = cards[0]?.account ?? reviewFixture().account!;
  mocks.discover.mockResolvedValue({cursor:{account:snapshot.account,next:101n,through:100n,candidates:[]},cards,complete:!historyDegraded,historyDegraded,historyError:historyDegraded?'pruned history unavailable':undefined,total:cards.length,page:0});
  const execute = vi.fn(), refresh = vi.fn();
  const state = {wallet:{account:snapshot.account,detectedChainId:11155111},snapshot,stale:false,loading:false,updating:false,blocked,tx:{},execute,refresh};
  await mount(<ReviewerInvitations gateway={{config:reviewConfig} as never} state={state as never}/>, '/sepolia/reviewer');
  return execute;
}
it('keeps a verified pending invitation actionable when unrelated history is pruned', async () => {
  const s=reviewFixture(), execute=await invitations([s],false,true);
  expect(document.querySelector('#reviewer-invitations')?.textContent).toContain(s.proposal.id);
  expect([...document.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent==='Nhận đánh giá')?.disabled).toBe(false);
  expect(document.body.textContent).toContain('Lịch sử lời mời chưa đầy đủ');expect(execute).not.toHaveBeenCalled();
});
it('keeps acceptance blocked when mandatory current revalidation is blocked', async () => {
  await invitations([reviewFixture()],true);expect([...document.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent==='Nhận đánh giá')?.disabled).toBe(true);
});
it.each(['closed','wrongReviewer'])('does not make %s invitation actionable', async reason => {
  const s=reviewFixture();if(reason==='closed')s.proposal.open=false;else s.proposal.proposedReviewer=s.creator;
  await invitations([s]);expect([...document.querySelectorAll('button')].find(b=>b.textContent==='Nhận đánh giá')).toBeUndefined();
});
it('separates pending, active and past decisions without invoking a transaction', async () => {
  const pending=reviewFixture(), active=activeReviewFixture(), past=activeReviewFixture();past.review.state=2;past.reviewId=`0x${'a'.repeat(64)}`;
  const execute=await invitations([pending,active,past]);
  expect(document.querySelector('#reviewer-invitations')?.querySelectorAll('article')).toHaveLength(1);
  expect(document.querySelector('#reviewer-current')?.querySelectorAll('.review-decision-card')).toHaveLength(1);
  expect([...document.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Quyết định trước đây · lịch sử')?.querySelectorAll('.review-decision-card')).toHaveLength(1);
  expect(document.querySelector('.task-attention-summary')?.textContent).toContain('1 lời mời đang chờ · 1 đánh giá đang hoạt động');expect(execute).not.toHaveBeenCalled();
});

it('direct escrow entry retains one native Home exit through its breadcrumb', async () => {
  await mount(<RouteTaskNavigation/>, '/sepolia');
  expect(document.querySelectorAll('a[href="/"]')).toHaveLength(1);
  expect(document.querySelector('.task-breadcrumbs a[href="/"]')?.textContent).toBe('Trang chủ');
  expect(document.querySelector('.contextual-back')).toBeNull();
});
it('escrow entry with prior app history retains contextual Back and its breadcrumb', async () => {
  window.history.replaceState({trustlaunchPreviousEntry: true}, '');
  try {
    await mount(<ContextualNavigation><RouteTaskNavigation/></ContextualNavigation>, '/sepolia');
    expect(document.querySelector('button.contextual-back')?.textContent).toContain('Quay lại trang trước');
    expect(document.querySelectorAll('a[href="/"]')).toHaveLength(1);
  } finally {window.history.replaceState({}, '');}
});
it('keeps the direct journey route falling back to the escrow explanation', async () => {
  await mount(<RouteTaskNavigation/>, '/demo/journey');
  expect(document.querySelector('a.contextual-back')?.getAttribute('href')).toBe('/about#smart-contract-escrow');
});
it('offers one single way back home on the project list, not a button and a breadcrumb', async () => {
  await mount(<RouteTaskNavigation/>, '/sepolia/projects');
  const home = [...document.querySelectorAll('a[href="/"]')];
  expect(home).toHaveLength(1);
  expect(home[0].closest('nav')).not.toBeNull();
});
it('on the published website the journey returns to the escrow explanation on /about', async () => {
  vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
  try {
    await mount(<RouteTaskNavigation/>, '/demo/journey');
    expect(document.querySelector('a.contextual-back')?.getAttribute('href')).toBe('/about#smart-contract-escrow');
  } finally {vi.unstubAllEnvs();}
});
it('keeps the contract release in project links and evidence return paths', () => {
  const path = `/sepolia/projects/0x${'a'.repeat(64)}`;
  expect(withTaskOrigin(`${path}?registry=v1#review`, 'reviewer')).toBe(`${path}?from=reviewer&registry=v1#review`);
  expect(evidenceBackPath(`${path}?from=reviewer&registry=v1#review`)).toBe(`${path}?from=reviewer&registry=v1#review`);
  expect(evidenceBackPath(`${path}?registry=v9`)).toBe('/sepolia/projects');
});
