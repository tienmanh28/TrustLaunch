// @vitest-environment happy-dom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {amountText, parseAmount, amountError} from './amount';
import {BeginnerFlow} from './BeginnerFlow';
import {currentTask, doneView, FLOWS, stepOf, stepStates, taskView, type Position} from './steps';
import {PEOPLE, SimWorld} from './sim/simWorld';
import type {Backend, CreateDraft, Role} from './types';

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
  it('offers the unfinished project first and opens a new form only when asked', async () => {
    const sim = fresh(); reach(sim, 'creator', 'waitFunding'); const backend = await show({mine: sim.mine('creator')});
    expect(host.querySelector('textarea')).toBeNull(); await press('Làm tiếp'); expect(backend.selectProject).toHaveBeenCalledWith(sim.current);
    await press('Tạo dự án mới'); expect(host.querySelector('textarea')).not.toBeNull();
  });
});
