// @vitest-environment happy-dom
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {bytesToString, keccak256, stringToBytes} from 'viem';
import {applyLocaleForTest, type Locale} from '../../i18n';
import {LocaleBoundary} from '../../i18n/LocaleBoundary';
import {BeginnerFlow} from './BeginnerFlow';
import {BeginnerHome} from './BeginnerHome';
import {SimBeginnerPage} from './SimBeginnerPage';
import {evidenceText, PEOPLE, reasonText, SimWorld} from './sim/simWorld';
import {resetSimulation} from './sim/useSimBackend';
import {currentTask, taskView} from './steps';
import type {Act, Backend, Role} from './types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
/** Accented letters; the English texts have none (the range skips × and ÷). */
const VIETNAMESE = /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u024f\u0300-\u036f\u1e00-\u1eff]/;
let root: Root, host: HTMLElement, visit = 0;
beforeEach(() => {localStorage.clear(); resetSimulation(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host);});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); applyLocaleForTest('vi'); resetSimulation();});

const speak = (locale: Locale) => act(async () => {applyLocaleForTest(locale);});
const press = async (label: string) => {const found = [...host.querySelectorAll('button')].find(item => item.textContent!.startsWith(label)); if (!found) throw new Error(`no button ${label}`); await act(async () => {found.click();});};
const type = async (field: HTMLInputElement | HTMLTextAreaElement, text: string) => {const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!; await act(async () => {set.call(field, text); field.dispatchEvent(new Event('input', {bubbles: true}));});};
/** Everything a visitor can see or hear: text, names, tooltips, placeholders and filled fields. */
const words = () => [host.textContent!, ...[...host.querySelectorAll('*')].flatMap(item => [...['aria-label', 'title', 'placeholder', 'alt'].map(name => item.getAttribute(name) ?? ''), (item as HTMLInputElement).value ?? ''])].join('\n');
const showPage = (path: string) => act(async () => root.render(<MemoryRouter key={++visit} initialEntries={[path]}><LocaleBoundary>{() => <Routes><Route path="/bat-dau/:flow" element={<SimBeginnerPage/>}/><Route path="/" element={<BeginnerHome simulated/>}/></Routes>}</LocaleBoundary></MemoryRouter>));
const backendOf = (sim: SimWorld, role: Role) => ({simulated: true, chainName: 'Test network', account: PEOPLE[role], walletReady: true, correctNetwork: true, connecting: false, projectId: sim.current, world: sim.world(role), mine: sim.mine(role), open: sim.open(), loading: false, updating: false,
  readError: '', tx: {phase: 'idle'}, busy: false, transactionUrl: () => undefined, projectPath: () => undefined, publish: (bytes: Uint8Array) => sim.publish(bytes), helpers: (as: Role, task: string) => sim.helpers(as, task),
  checkFile: async () => ({status: 'match'}), loadText: async (uri: string) => {const bytes = sim.file(uri)!; return {text: bytesToString(bytes), hash: keccak256(bytes)};},
  examples: {draft: () => sim.nextSample(), evidence: evidenceText, reason: reasonText, reviewer: PEOPLE.reviewer}}) as unknown as Backend;
/** A fresh visit each time, so no screen of the step before is in the way. */
const show = (sim: SimWorld, role: Role, extra: Partial<Backend> = {}) => act(async () => root.render(<MemoryRouter key={++visit}><LocaleBoundary>{() => <BeginnerFlow role={role} backend={{...backendOf(sim, role), ...extra}}/>}</LocaleBoundary></MemoryRouter>));
const fresh = () => new SimWorld(1_800_000_000n);
const taskOf = (sim: SimWorld, role: Role) => currentTask(role, sim.world(role), PEOPLE[role]);
/** Does what the current step asks for, with the example words. */
function forward(sim: SimWorld, role: Role) {
  const task = taskOf(sim, role), world = sim.world(role), project = world.project;
  const view = taskView(role, task, world, project ? project.fundingGoal - project.totalContributed : 0n);
  if (view.form === 'create') {const draft = sim.nextSample(); sim.execute(role, {via: 'create', draft, uri: sim.publish(stringToBytes(draft.title))});}
  else if (view.form === 'evidence') {const bytes = stringToBytes(evidenceText(world.info!.criteria[0], undefined)); sim.execute(role, {via: 'escrow', action: {kind: 'submitEvidence', milestoneId: project!.currentMilestoneId, evidenceHash: keccak256(bytes), evidenceURI: sim.publish(bytes)}});}
  else if (view.form === 'invite') sim.execute(role, {via: 'review', action: {kind: 'proposeReview', projectId: sim.current!, milestoneId: project!.currentMilestoneId, reviewer: PEOPLE.reviewer, snapshot: world.review!.review.snapshot}});
  else if (view.act) sim.execute(role, view.act);
  else {const helper = sim.helpers(role, task)[0]; if (!helper) return false; helper.run();}
  return true;
}
const reach = (sim: SimWorld, role: Role, wanted: string) => {for (let turn = 0; turn < 40; turn++) {if (taskOf(sim, role) === wanted) return; if (!forward(sim, role)) break;} throw new Error(`never reached ${wanted}`);};

describe('changing the language in the middle of a flow', () => {
  it('keeps the step and the typed words, in both directions', async () => {
    await showPage('/bat-dau/tao-du-an'); await press('Điền sẵn ví dụ');
    const title = host.querySelector<HTMLInputElement>('.bf-center input:not([type=radio])')!, promise = host.querySelectorAll('textarea')[1];
    await type(title, 'Vườn của tôi');
    const before = promise.value; expect(before).not.toBe('');
    await speak('en');
    // The same fields, not new ones that happen to look alike. An example that was filled in is the visitor's own text by now.
    expect(host.contains(title)).toBe(true); expect(title.value).toBe('Vườn của tôi'); expect(promise.value).toBe(before);
    expect(host.textContent).toContain('SIMULATION'); expect(host.textContent).not.toContain('MÔ PHỎNG');
    await press('Review and continue'); const heading = host.querySelector('h2')!.textContent; expect(host.textContent).toContain('Vườn của tôi');
    await speak('vi'); expect(host.querySelector('.bf-center textarea')).toBeNull(); expect(host.querySelector('h2')!.textContent).not.toBe(heading);
    expect(host.textContent).toContain('Vườn của tôi'); expect(host.textContent).toContain('Đưa file lên và kiểm tra');
  });
  it('keeps the simulated project where it was', () => {
    const sim = fresh(); reach(sim, 'creator', 'waitDecision'); const saved = sim.save(), project = sim.current;
    applyLocaleForTest('en'); expect(taskOf(sim, 'creator')).toBe('waitDecision'); expect(sim.current).toBe(project); expect(sim.save()).toBe(saved);
  });
});

describe('the English screens', () => {
  it('have no Vietnamese letters on the first page and in the create form with its review', async () => {
    await speak('en'); await showPage('/'); expect(host.textContent).toContain('Vaulty'); expect(words()).not.toMatch(VIETNAMESE);
    await showPage('/bat-dau/tao-du-an'); expect(words()).not.toMatch(VIETNAMESE);
    // An empty form explains every missing field.
    await press('Review and continue'); expect(words()).not.toMatch(VIETNAMESE);
    await press('Fill in an example'); expect(words()).not.toMatch(VIETNAMESE);
    await press('Review and continue'); expect(host.querySelector('.bf-center textarea')).toBeNull(); expect(words()).not.toMatch(VIETNAMESE);
  });
  const FEWEST = {creator: 10, contributor: 5, reviewer: 5};
  it.each(['creator', 'contributor', 'reviewer'] as Role[])('have no Vietnamese letters on any step of the %s', async role => {
    await speak('en'); const sim = fresh(), seen = new Set<string>(); if (role !== 'creator') sim.prepare(role);
    for (let turn = 0; turn < 30; turn++) {
      const task = taskOf(sim, role);
      if (role === 'contributor' && task === 'choose') sim.current = sim.open()[0].id;
      await show(sim, role); expect(words(), task).not.toMatch(VIETNAMESE);
      seen.add(task);
      if (task === 'decide') {
        const {evidenceURI} = sim.world(role).project!.milestones[0]; expect(host.querySelector('textarea')).not.toBeNull();
        expect(bytesToString(sim.file(evidenceURI)!)).not.toMatch(VIETNAMESE); sim.nextByOthers(sim.current!)!.run(); continue;
      }
      if (!forward(sim, role)) break;
    }
    expect(seen.size).toBeGreaterThanOrEqual(FEWEST[role]);
  });
  it('have no Vietnamese letters after a refusal', async () => {
    await speak('en'); const sim = fresh(); reach(sim, 'creator', 'waitDecision'); sim.helpers('creator', 'waitDecision').find(item => item.id === 'reject')!.run();
    await show(sim, 'creator'); expect(sim.world('creator').refusal).toBeTruthy(); expect(host.textContent).toContain(sim.world('creator').refusal!); expect(words()).not.toMatch(VIETNAMESE);
  });
});

describe('content that is hashed', () => {
  it('stays the same content with the same hash after the language changes', async () => {
    const sim = fresh(); reach(sim, 'creator', 'invite'); sim.nextByOthers(sim.current!, PEOPLE.reviewer)!.run(); sim.nextByOthers(sim.current!, PEOPLE.reviewer)!.run();
    const read = () => {const {evidenceHash, evidenceURI} = sim.world('reviewer').project!.milestones[0]; return {evidenceHash, text: bytesToString(sim.file(evidenceURI)!), info: sim.world('reviewer').info};};
    const before = read(); expect(before.text).toContain('Bằng chứng'); expect(before.evidenceHash).toBe(keccak256(stringToBytes(before.text)));
    await show(sim, 'reviewer'); expect(host.textContent).toContain('Đã dựng xong 10 luống rau');
    await speak('en'); expect(read()).toEqual(before);
    // The reviewer still reads the words that were locked, inside an English page.
    expect(host.textContent).toContain('Đã dựng xong 10 luống rau'); expect(host.textContent).toContain('Not passed');
    await show(sim, 'reviewer'); expect(host.textContent).toContain('Đã dựng xong 10 luống rau');
  });
  it('shows and submits the same fingerprint for the evidence that a visitor wrote', async () => {
    const sim = fresh(), sent: Act[] = [], text = 'Đã trồng xong.', hash = keccak256(stringToBytes(text)); reach(sim, 'creator', 'evidence');
    await show(sim, 'creator', {run: async act => {sent.push(act); return false;}}); await type(host.querySelector('textarea')!, text); await press('Tiếp tục');
    const shown = () => host.querySelector('.bf-more code')!.textContent; expect(shown()).toBe(hash);
    await speak('en'); expect(host.querySelector('.bf-summary pre')!.textContent).toBe(text); expect(shown()).toBe(hash);
    await press('Upload and check the file'); expect(shown()).toBe(hash); await press('Submit evidence');
    const {action} = sent[0] as {action: {evidenceHash: string; evidenceURI: string}}; expect(action.evidenceHash).toBe(hash); expect(bytesToString(sim.file(action.evidenceURI)!)).toBe(text);
  });
  it('tells the story of a Vietnamese sample in English, and counts both names as one sample', () => {
    const sim = fresh(), draft = sim.nextSample(); sim.execute('creator', {via: 'create', draft, uri: sim.publish(new Uint8Array([1]))});
    applyLocaleForTest('en'); expect(evidenceText(draft.milestones[0].criteria, undefined)).toContain('All 10 vegetable beds'); expect(sim.nextSample().title).toBe('Bookcase at the school gate');
  });
});
