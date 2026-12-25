// @vitest-environment happy-dom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {amountText, parseAmount, amountError} from './amount';
import {BeginnerFlow} from './BeginnerFlow';
import {keccak256, stringToBytes} from 'viem';
import {currentTask, doneView, FLOWS, milestoneText, settled, stepOf, stepStates, taskView, type Position} from './steps';
import {evidenceText, PEOPLE, reasonText, SimWorld} from './sim/simWorld';
import {resetSimulation} from './sim/useSimBackend';
import {SimBeginnerPage} from './SimBeginnerPage';
import type {Backend, CreateDraft, Role} from './types';
import {draftErrors} from './createTerms';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
const draft: CreateDraft = {title: 'Lớp vẽ', description: 'Dạy vẽ miễn phí.', fundingDays: 7, milestones: [{criteria: 'Dạy đủ 8 buổi.', amount: '60', days: 14}]};
const at = (sim: SimWorld, role: Role): Position => {const world = sim.world(role), task = currentTask(role, world, PEOPLE[role]); return {task, step: stepOf(role, task, world)!, world};};
const help = (sim: SimWorld, role: Role, name: string) => {const helper = sim.helpers(role, at(sim, role).task).find(item => item.id === name); if (!helper) throw new Error(`no helper ${name} at ${at(sim, role).task}`); helper.run();};
/** Presses the main button of the current step until the wanted task is reached. */
function reach(sim: SimWorld, role: Role, wanted: string) {
  for (let turn = 0; turn < 40; turn++) {
    const {task, world} = at(sim, role); if (task === wanted) return;
    const view = taskView(role, task, world, world.project ? world.project.fundingGoal - world.project.totalContributed : 0n);
    if (view.form === 'create') sim.execute(role, {via: 'create', draft, uri: sim.publish(new Uint8Array([1]))});
    else if (view.form === 'evidence') sim.execute(role, {via: 'escrow', action: {kind: 'submitEvidence', milestoneId: world.project!.currentMilestoneId, evidenceHash: `0x${'11'.repeat(32)}`, evidenceURI: sim.publish(new Uint8Array([2]))}});
    else if (view.form === 'invite') sim.execute(role, {via: 'review', action: {kind: 'proposeReview', projectId: sim.current!, milestoneId: world.project!.currentMilestoneId, reviewer: PEOPLE.reviewer, snapshot: world.review!.review.snapshot}});
    else if (view.act) sim.execute(role, view.act); else sim.helpers(role, task)[0].run();
  }
  throw new Error(`never reached ${wanted}`);
}
const fresh = () => new SimWorld(1_800_000_000n);
const notes = (sim: SimWorld, role: Role, step = at(sim, role).step) => Object.fromEntries(stepStates(FLOWS[role], step, sim.world(role)).map((item, index) => [FLOWS[role].steps[index].id, item.note]));

describe('amounts typed in the beginner screens', () => {
  it('reads the decimal comma that the screens themselves show', () => {
    expect(parseAmount('133,333334')).toBe(133_333_334n); expect(parseAmount('12.5')).toBe(12_500_000n); expect(parseAmount('1.000,5')).toBe(1_000_500_000n);
  });
  it('still refuses text that could be thousands or decimals', () => {for (const text of ['1.000', '1,000']) expect(amountError(text)).toContain('Không rõ');});
  it('writes back what it can read, for every fraction length', () => {
    for (const value of [133_333_334n, 133_333_000n, 1_000_000_000n, 500_000n, 1_234_500_000n]) {expect(amountText(value)).not.toMatch(/\d\.\d/); expect(parseAmount(amountText(value))).toBe(value);}
  });
  it('explains a wrong character without asking for a decimal point', () => {expect(amountError('mười')).not.toContain('dấu chấm');});
});

describe('what the cards promise', () => {
  it('does not promise another invitation when the contract has no time left for one', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitAcceptance');
    const {review} = sim.world('creator'), facts = taskView('creator', 'waitAcceptance', sim.world('creator')).facts.map(item => item.text).join(' ');
    // The first invitation already runs to the last moment at which a review may start.
    expect(review!.proposal.acceptBy).toBeGreaterThanOrEqual(review!.milestone.reviewDeadline - review!.minimumReviewTime);
    expect(facts).toContain('không còn kịp mời người khác'); expect(facts).not.toContain('mời được người khác');
  });
  it('lets the creator take an unanswered invitation back while there is still time', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitAcceptance');
    const cancel = taskView('creator', 'waitAcceptance', sim.world('creator')).cancel!;
    sim.execute('creator', cancel.act); expect(at(sim, 'creator').task).toBe('invite');
  });
  it('says that nobody answered, not that the work was refused', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); help(sim, 'creator', 'silent');
    const before = at(sim, 'creator'); sim.execute('creator', taskView('creator', before.task, before.world).act!);
    const view = doneView('creator', before, at(sim, 'creator'))!;
    expect(view.title).toBe('Lần này chưa có kết quả'); expect(view.text).toContain('không trả lời');
  });
  it('still says that refused work was refused', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); const before = at(sim, 'creator'); help(sim, 'creator', 'reject');
    expect(doneView('creator', before, at(sim, 'creator'))!.title).toBe('Lần này chưa được duyệt');
  });
  it('tells a reviewer with no stake that an invitation is already waiting', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitAcceptance'); sim.execute('reviewer', {via: 'escrow', action: {kind: 'faucet'}});
    const {task, world} = at(sim, 'reviewer'); expect(task).toBe('stake');
    expect(taskView('reviewer', task, world).facts.map(item => item.text).join(' ')).toContain('một lời mời đang chờ');
  });
});

describe('a project with two milestones', () => {
  const two: CreateDraft = {...draft, milestones: [draft.milestones[0], {criteria: 'Triển lãm tranh.', amount: '40', days: 14}]};
  const start = () => {const sim = fresh(); sim.execute('creator', {via: 'create', draft: two, uri: sim.publish(new Uint8Array([1]))}); return sim;};
  it('celebrates money only when it has arrived, and names the milestone it belongs to', () => {
    const sim = start(); reach(sim, 'creator', 'finalize');
    const approved = at(sim, 'creator'); reach(sim, 'creator', 'withdraw');
    const closed = at(sim, 'creator');
    expect(closed.world.project!.currentMilestoneId).toBe(1n);
    expect(doneView('creator', approved, closed)).toBeUndefined();
    expect(settled(closed)).toBe(settled(approved));
    expect([milestoneText(approved), milestoneText(closed)]).toEqual(['Cột mốc 1 trên 2', 'Cột mốc 1 trên 2']);
    reach(sim, 'creator', 'evidence');
    const view = doneView('creator', closed, at(sim, 'creator'))!;
    expect(view.title).toBe('60 mUSDC đã về ví!'); expect(view.text).toContain('Xong cột mốc 1.');
    expect(milestoneText(at(sim, 'creator'))).toBe('Cột mốc 2 trên 2');
  });
  it('still names the last milestone while its money waits', () => {
    const sim = start(); reach(sim, 'creator', 'withdraw'); reach(sim, 'creator', 'evidence'); reach(sim, 'creator', 'withdraw');
    expect(milestoneText(at(sim, 'creator'))).toBe('Cột mốc 2 trên 2');
  });
});

describe('a review that ran out of time', () => {
  const DAY = 86_400n;
  const facts = (sim: SimWorld, role: Role) => {const {task, world} = at(sim, role); return taskView(role, task, world).facts.map(item => item.text).join(' ');};
  /** Anyone may call processMilestoneTimeout on the escrow directly, so the coordinator's own records can lag behind it. */
  const expireDirectly = (sim: SimWorld) => {sim.chain.warp(2n * DAY + 1n); sim.chain.processTimeout(PEOPLE.contributor, sim.current!, 0n);};
  const refuseOnce = (sim: SimWorld) => {
    reach(sim, 'creator', 'waitDecision'); sim.chain.recordDecision(PEOPLE.reviewer, sim.current!, false, `0x${'22'.repeat(32)}`); reach(sim, 'creator', 'waitAcceptance');
  };
  it('leaves the creator no dead end when the project stopped while an invitation was still open', () => {
    const sim = fresh(); refuseOnce(sim); expireDirectly(sim);
    const stopped = at(sim, 'creator');
    expect(stopped.world.project!.projectState).toBe(2); expect(stopped.world.review!.project.reserved).toBe(10_000_000n);
    expect([stopped.task, stopped.step]).toEqual(['expireInvitation', 'unused']);
    const card = taskView('creator', stopped.task, stopped.world);
    expect(card.why).not.toContain('mời người khác'); expect(card.facts.map(item => item.text).join(' ')).not.toContain('Còn mời được');
    const before = sim.chain.balance(PEOPLE.creator);
    reach(sim, 'creator', 'failed');
    expect(sim.chain.balance(PEOPLE.creator) - before).toBe(10_000_000n);
  });
  it('tells the creator about the second attempt when someone else already recorded the missed deadline', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); expireDirectly(sim);
    expect(at(sim, 'creator').task).toBe('settleTimeout');
    expect(facts(sim, 'creator')).toContain('nộp lại một lần'); expect(facts(sim, 'creator')).not.toContain('dừng');
    sim.execute('creator', taskView('creator', 'settleTimeout', sim.world('creator')).act!);
    expect(at(sim, 'creator').task).toBe('evidence');
  });
  it('says the project stops when the second review is missed, and that it already stopped when it did', () => {
    const sim = fresh(); refuseOnce(sim); sim.chain.acceptReview(PEOPLE.reviewer, sim.current!); sim.chain.warp(2n * DAY + 1n);
    expect(facts(sim, 'creator')).toContain('dự án dừng và mở hoàn tiền');
    sim.chain.processTimeout(PEOPLE.contributor, sim.current!, 0n);
    expect(at(sim, 'creator').task).toBe('settleTimeout'); expect(facts(sim, 'creator')).toContain('Dự án đã dừng');
  });
  it('promises the backer a refund at the deadline only when the contract gives one', () => {
    const backed = () => {
      const sim = fresh(); reach(sim, 'creator', 'waitFunding'); sim.chain.gift(PEOPLE.contributor, 60_000_000n);
      sim.chain.approve(PEOPLE.contributor, sim.chain.escrowOf(sim.current!), 60_000_000n); sim.chain.contribute(PEOPLE.contributor, sim.current!, 60_000_000n);
      return sim;
    };
    const sim = backed(); reach(sim, 'creator', 'waitDecision');
    expect(facts(sim, 'contributor')).toContain('được nộp lại một lần'); expect(facts(sim, 'contributor')).not.toContain('Quá hạn mà không xong thì bạn nhận lại phần của mình');
    const second = backed(); refuseOnce(second);
    expect(facts(second, 'contributor')).toContain('Quá hạn mà không xong thì bạn nhận lại phần của mình');
  });
});

describe('money that has not moved', () => {
  it('does not celebrate an uncollected reward when a new invitation takes its place', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); help(sim, 'creator', 'next');
    const waiting = at(sim, 'reviewer'); expect(waiting.task).toBe('reward');
    const collected = {...waiting.world, me: {...waiting.world.me!, rewardAvailable: 0n}};
    expect(doneView('reviewer', waiting, {...waiting, task: 'accept', step: 'invitation'})).toBeUndefined();
    expect(doneView('reviewer', waiting, {task: 'waitInvitation', step: 'invitation', world: collected})!.title).toBe('10 mUSDC đã về ví!');
  });
  it('does not celebrate a deposit that is still in the contract', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); help(sim, 'creator', 'next');
    const {world} = at(sim, 'reviewer'), leaving: Position = {task: 'waitStake', step: 'leave', world};
    expect(world.me!.principal).toBe(100_000_000n);
    expect(doneView('reviewer', leaving, {task: 'accept', step: 'invitation', world})).toBeUndefined();
    expect(doneView('reviewer', leaving, {task: 'stake', step: 'stake', world: {...world, me: {...world.me!, principal: 0n}}})!.title).toBe('Tiền cọc đã về ví!');
  });
});

describe('a refusal', () => {
  it('shows the creator the reason that the reviewer wrote in the simulation', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision');
    const reason = 'Ảnh chỉ có 5 buổi.', review = sim.world('reviewer').review!;
    sim.publish(new TextEncoder().encode(reason));
    sim.execute('reviewer', {via: 'review', action: {kind: 'recordDecision', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot, approved: false, rationaleHash: keccak256(stringToBytes(reason))}});
    expect(at(sim, 'creator').task).toBe('evidence'); expect(sim.world('creator').refusal).toBe(reason);
  });
  it('tells the reviewer when no other try is left', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision');
    const text = () => taskView('reviewer', 'decide', sim.world('reviewer')).facts.map(item => item.text).join(' ');
    expect(text()).not.toContain('lần nộp cuối'); help(sim, 'creator', 'reject'); reach(sim, 'creator', 'waitDecision');
    expect(text()).toContain('lần nộp cuối');
  });
});

describe('ticks in the list of steps', () => {
  it('never says a refund happened when the project was completed', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); sim.execute('contributor', {via: 'escrow', action: {kind: 'faucet'}}); reach(sim, 'contributor', 'track'); help(sim, 'contributor', 'finish');
    expect(at(sim, 'contributor').task).toBe('completed'); expect(notes(sim, 'contributor')).toMatchObject({fund: 'Đã xong', track: 'Đã xong', refund: 'Không cần tới'});
  });
  it('says so when the refund did happen', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); sim.execute('contributor', {via: 'escrow', action: {kind: 'faucet'}});
    sim.execute('contributor', {via: 'escrow', action: {kind: 'approve', amount: 10_000_000n}}); sim.execute('contributor', {via: 'escrow', action: {kind: 'contribute', amount: 10_000_000n}});
    help(sim, 'contributor', 'underfunded'); for (let i = 0; i < 2; i++) {const {task, world} = at(sim, 'contributor'); sim.execute('contributor', taskView('contributor', task, world).act!);}
    expect(at(sim, 'contributor').task).toBe('refunded'); expect(notes(sim, 'contributor').refund).toBe('Đã xong');
  });
  it('shows a reviewer who has finished every step as finished, with the stake still in place', () => {
    const sim = fresh(); reach(sim, 'reviewer', 'accept'); const world = sim.world('reviewer'); sim.execute('reviewer', taskView('reviewer', 'accept', world).act!);
    const review = sim.world('reviewer').review!; sim.execute('reviewer', {via: 'review', action: {kind: 'recordDecision', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot, approved: true, rationaleHash: `0x${'22'.repeat(32)}`}});
    reach(sim, 'reviewer', 'waitInvitation');
    expect(notes(sim, 'reviewer', 'end')).toMatchObject({token: 'Đã xong', invitation: 'Đã xong', reward: 'Đã xong', leave: 'Để sau cũng được'});
  });
  it('marks only what really happened when a project never got its funding', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); help(sim, 'creator', 'underfunded'); sim.execute('creator', taskView('creator', at(sim, 'creator').task, sim.world('creator')).act!);
    expect(notes(sim, 'creator')).toMatchObject({tell: 'Đã xong', budget: 'Đã xong', funding: 'Đã dừng', start: 'Đã dừng', badge: 'Đã dừng'});
  });
});

describe('the simulation keeps its place', () => {
  it('comes back exactly as it was after a reload', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision');
    const again = SimWorld.restore(sim.save())!; expect(again.world('creator')).toEqual(sim.world('creator')); expect(again.current).toBe(sim.current);
    help(again, 'creator', 'next'); expect(at(again, 'creator').task).toBe('finalize');
  });
  it('starts clean when the stored text cannot be read', () => {for (const text of ['', '{', '{}', '[]', 'null', '{"chain":{}}']) expect(SimWorld.restore(text)).toBeUndefined();});
  it('lets a visitor open the reviewer role at its first step after others finished the project', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); sim.execute('contributor', {via: 'escrow', action: {kind: 'faucet'}}); reach(sim, 'contributor', 'track'); help(sim, 'contributor', 'finish');
    expect(at(sim, 'reviewer').task).toBe('token'); expect(sim.acted.has('creator')).toBe(true); expect(sim.acted.has('reviewer')).toBe(false);
  });
});

describe('the create form on the full site', () => {
  let root: Root, host: HTMLElement;
  beforeEach(() => {localStorage.clear(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host);});
  afterEach(async () => {await act(async () => root.unmount()); host.remove();});
  const show = async (extra: Partial<Backend> = {}) => {
    const backend = {simulated: false, chainName: 'Sepolia', account: PEOPLE.creator, walletReady: true, correctNetwork: true, connecting: false, connect: vi.fn(), switchNetwork: vi.fn(), selectProject: vi.fn(), world: {}, mine: [], open: [],
      loading: false, updating: false, readError: '', refresh: vi.fn(), tx: {phase: 'idle'}, busy: false, dismissError: vi.fn(), recheck: vi.fn(), run: vi.fn(async () => true), checkFile: vi.fn(async () => ({status: 'match'})), loadText: vi.fn(), transactionUrl: () => undefined, projectPath: () => undefined, ...extra} as unknown as Backend;
    await act(async () => root.render(<MemoryRouter><BeginnerFlow role="creator" backend={backend}/></MemoryRouter>)); return backend;
  };
  const press = async (label: string | RegExp) => {const button = [...host.querySelectorAll('button')].find(item => item.textContent!.match(label)); if (!button) throw new Error(`no button ${label}`); await act(async () => {button.click();});};
  it('forgets the draft once the project exists, so the next project starts empty', async () => {
    localStorage.setItem('trustlaunch:beginner:create:v1', JSON.stringify(draft)); const backend = await show();
    await press('Xem lại và tiếp tục'); await press('Kiểm tra file'); await press('Tạo dự án');
    expect(backend.run).toHaveBeenCalledOnce(); expect(localStorage.getItem('trustlaunch:beginner:create:v1')).toBeNull();
  });
  it('keeps the draft when the wallet refuses', async () => {
    localStorage.setItem('trustlaunch:beginner:create:v1', JSON.stringify(draft)); await show({run: vi.fn(async () => false)});
    await press('Xem lại và tiếp tục'); await press('Kiểm tra file'); await press('Tạo dự án'); expect(localStorage.getItem('trustlaunch:beginner:create:v1')).toContain('Lớp vẽ');
  });
  it('gives the keyboard focus back to the send button when a background read ends, and only then', async () => {
    const sim = fresh(); reach(sim, 'creator', 'activate'); const state = {projectId: sim.current, world: sim.world('creator')};
    await show(state); const send = () => [...host.querySelectorAll('button')].find(item => item.textContent!.startsWith('Khởi động'))!;
    send().focus(); await show({...state, updating: true}); (document.activeElement as HTMLElement | null)?.blur(); await show(state); expect(document.activeElement).toBe(send());
    const other = host.querySelector('a')!; other.focus(); await show({...state, updating: true}); await show(state); expect(document.activeElement).toBe(other);
  });
  it('offers the unfinished project first and opens a new form only when asked', async () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); const backend = await show({mine: sim.mine('creator')});
    expect(host.querySelector('textarea')).toBeNull(); await press('Làm tiếp'); expect(backend.selectProject).toHaveBeenCalledWith(sim.current);
    await press('Tạo dự án mới'); expect(host.querySelector('textarea')).not.toBeNull();
  });
});

describe('the example words of the simulation', () => {
  /** Another person's work in the same project, up to the wanted task. */
  const samples = () => {const sim = fresh(), drafts: CreateDraft[] = []; for (let turn = 0; turn < 3; turn++) {const next = sim.nextSample(); drafts.push(next); sim.execute('creator', {via: 'create', draft: next, uri: sim.publish(new Uint8Array([turn]))});} return drafts;};
  it('fills the create form completely, and offers another project each time while there is one', () => {
    const drafts = samples(); expect(new Set(drafts.map(item => item.title)).size).toBe(3);
    for (const item of drafts) expect(draftErrors(item)).toEqual({});
  });
  it('tells one story for every promise: evidence, refusal, second try and approval belong together', () => {
    for (const {criteria} of samples().flatMap(item => item.milestones)) {
      const first = evidenceText(criteria, undefined), again = evidenceText(criteria, 'refused');
      // A known promise has its own words, never the general ones for a promise that the visitor wrote.
      expect(first).not.toContain('Đã làm xong điều đã hứa'); expect(again.startsWith(first.split('\n\nĐây')[0])).toBe(true); expect(again).not.toBe(first);
      expect(reasonText(criteria, false, undefined)).toContain('Bạn '); expect(reasonText(criteria, false, 'refused')).not.toContain('Bạn ');
      expect(new Set([reasonText(criteria, true, undefined), reasonText(criteria, false, undefined), reasonText(criteria, false, 'refused')]).size).toBe(3);
    }
  });
  it('still has words for a promise that the visitor wrote', () => {expect(evidenceText('Dạy đủ 8 buổi.', undefined)).toContain('Dạy đủ 8 buổi.'); expect(reasonText('Dạy đủ 8 buổi.', false, undefined)).toContain('chưa đủ');});
  it('does not claim that something was put right when nobody had answered the first try', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); help(sim, 'creator', 'silent'); const before = at(sim, 'creator'); sim.execute('creator', taskView('creator', before.task, before.world).act!);
    sim.nextByOthers(sim.current!)!.run(); const {evidenceURI} = sim.world('creator').project!.milestones[0], text = new TextDecoder().decode(sim.file(evidenceURI));
    expect(text).toContain('lần trước chưa có ai thẩm định'); expect(text).not.toContain('Bổ sung');
  });
});

describe('the example button', () => {
  let root: Root, host: HTMLElement;
  beforeEach(() => {localStorage.clear(); resetSimulation(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host);});
  afterEach(async () => {await act(async () => root.unmount()); host.remove(); resetSimulation();});
  const EXAMPLE = 'Điền sẵn ví dụ', button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent!.startsWith(label));
  const press = async (label: string) => {const found = button(label); if (!found) throw new Error(`no button ${label}`); await act(async () => {found.click();});};
  const type = async (field: HTMLInputElement | HTMLTextAreaElement, text: string) => {const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!; await act(async () => {set.call(field, text); field.dispatchEvent(new Event('input', {bubbles: true}));});};
  const live = {simulated: false, chainName: 'Sepolia', walletReady: true, correctNetwork: true, connecting: false, mine: [], open: [], loading: false, updating: false, readError: '', tx: {phase: 'idle'}, busy: false, transactionUrl: () => undefined, projectPath: () => undefined, loadText: async () => ({text: 'Đã dạy 8 buổi.', hash: '0x'})};
  // Each call is a fresh visit: the same project one step further would first show what has just been finished.
  let visit = 0;
  const show = async (sim: SimWorld, role: Role, extra: object = {}) => {
    const backend = {...live, account: PEOPLE[role], projectId: sim.current, world: sim.world(role), ...extra} as unknown as Backend;
    await act(async () => root.render(<MemoryRouter key={++visit}><BeginnerFlow role={role} backend={backend}/></MemoryRouter>));
  };
  const examples = {draft: () => draft, evidence: evidenceText, reason: reasonText, reviewer: PEOPLE.reviewer};
  it('fills the create form of the public simulation, and the words stay editable', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/bat-dau/tao-du-an']}><Routes><Route path="/bat-dau/:flow" element={<SimBeginnerPage/>}/></Routes></MemoryRouter>));
    const title = host.querySelector<HTMLInputElement>('.bf-center input:not([type=radio])')!; expect(title.value).toBe('');
    await press(EXAMPLE); expect(title.value).toBe('Vườn rau trên sân thượng'); await type(title, 'Vườn rau của tôi'); expect(title.value).toBe('Vườn rau của tôi');
    await press('Xem lại và tiếp tục'); expect(host.textContent).toContain('Vườn rau của tôi'); expect(button('Đưa file lên và kiểm tra')).toBeTruthy();
  });
  it('starts the invitation empty and fills the wallet of the reviewer role', async () => {
    const sim = fresh(); reach(sim, 'creator', 'invite'); await show(sim, 'creator', {simulated: true, examples});
    const field = host.querySelector<HTMLInputElement>('.bf-center input')!; expect(field.value).toBe(''); await press(EXAMPLE); expect(field.value).toBe(PEOPLE.reviewer);
  });
  it('explains the decision that is chosen, and never replaces words the visitor changed', async () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); await show(sim, 'reviewer', {simulated: true, examples});
    const field = host.querySelector('textarea')!, refuse = host.querySelectorAll<HTMLInputElement>('.bf-decision input')[1];
    await press(EXAMPLE); const pass = field.value; expect(pass).toBe(reasonText('Dạy đủ 8 buổi.', true, undefined));
    // Only the words are filled: the decision and the promise to have read the evidence stay with the visitor.
    expect([...host.querySelectorAll<HTMLInputElement>('.bf-center input:checked')]).toEqual([]);
    await act(async () => {refuse.click();}); expect(field.value).toBe(reasonText('Dạy đủ 8 buổi.', false, undefined));
    await type(field, 'Thiếu ảnh buổi 3.'); await act(async () => {refuse.click();}); expect(field.value).toBe('Thiếu ảnh buổi 3.');
  });
  it('gives back what the visitor had typed, even after a second example', async () => {
    const sim = fresh(); reach(sim, 'creator', 'evidence'); await show(sim, 'creator', {simulated: true, examples}); const back = 'Lấy lại chữ của mình';
    const field = host.querySelector('textarea')!; await press(EXAMPLE); expect(button(back)).toBeUndefined();
    await type(field, 'Chữ của tôi.'); await press(EXAMPLE); await press(EXAMPLE); expect(field.value).toBe(evidenceText('Dạy đủ 8 buổi.', undefined));
    await press(back); expect(field.value).toBe('Chữ của tôi.'); expect(button(back)).toBeUndefined(); expect(document.activeElement).toBe(button(EXAMPLE));
    // Words written over the example are not lost when the older ones come back: the button swaps the two.
    await press(EXAMPLE); await type(field, 'Chữ mới hơn.'); await press(back); expect(field.value).toBe('Chữ của tôi.');
    await press(back); expect(field.value).toBe('Chữ mới hơn.');
  });
  it('is on no form that leads to a real signature', async () => {
    for (const [role, task] of [['creator', 'create'], ['creator', 'evidence'], ['creator', 'invite'], ['reviewer', 'decide']] as [Role, string][]) {
      const sim = fresh(); if (task === 'decide') reach(sim, 'creator', 'waitDecision'); else if (task !== 'create') reach(sim, 'creator', task);
      await show(sim, role); expect(host.querySelector('.bf-center textarea, .bf-center input'), task).toBeTruthy(); expect(button(EXAMPLE), task).toBeUndefined();
    }
  });
});
