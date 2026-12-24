import {describe, expect, it} from 'vitest';
import {keccak256, parseUnits} from 'viem';
import {currentTask, moneyCells, taskView} from '../steps';
import type {Act, Role} from '../types';
import {SIM, SimRevert} from './simChain';
import {NEIGHBOUR, OTHER_REVIEWER, PEOPLE, SimWorld} from './simWorld';

const ROLES: Role[] = ['creator', 'contributor', 'reviewer'];
const rng = (seed: number) => () => {seed = seed * 1_103_515_245 + 12_345 & 0x7fffffff; return seed / 0x7fffffff;};
const draft = (milestones: number) => ({title: 'Dự án thử', description: 'Mô tả đủ dài.', fundingDays: 7, milestones: Array.from({length: milestones}, (_, index) => ({criteria: `Việc ${index + 1} đã xong.`, amount: '60', days: 14}))});

/** Walks the published simulation the way visitors do: any role, any offered button, in any order. */
function walk(seed: number, reload = false) {
  const random = rng(seed), seen = new Set<string>();
  let sim = new SimWorld(1_800_000_000n);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const bytes = (text: string) => new TextEncoder().encode(text);
  for (let turn = 0; turn < 90; turn++) {
    const role = pick(ROLES), leaving = role === 'reviewer' && random() < .2;
    if (reload && turn % 3 === seed % 3) {const again = SimWorld.restore(sim.save()); expect(again, 'a saved world must open again').toBeDefined(); sim = again!;}
    sim.prepare(role);
    const id = sim.current && sim.belongs(role, sim.current) ? sim.current : undefined, world = sim.world(role, id ?? null);
    const task = currentTask(role, world, PEOPLE[role], leaving);
    // The form accepts no more than the project still needs and the wallet holds.
    const room = world.project ? world.project.fundingGoal - world.project.totalContributed : 0n, amount = [room, world.me!.balance, parseUnits('20', 6)].reduce((least, value) => value < least ? value : least);
    const view = taskView(role, task, world, amount);
    seen.add(`${role}:${task}`);
    expect(view.title, `${role}:${task}`).toBeTruthy();
    expect(moneyCells(role, world, PEOPLE[role]).length).toBeGreaterThan(1);
    const helpers = sim.helpers(role, task);
    if (helpers.length && (view.wait && !(view.cancel && role === 'creator' && random() < .3) || !view.wait && random() < .3)) {pick(helpers).run(); continue;}
    let act: Act | undefined = view.act;
    if (view.form === 'create') act = {via: 'create', draft: draft(random() < .4 ? 2 : 1), uri: sim.publish(bytes(`p${seed}${turn}`))};
    const {project, review} = world;
    if (view.form === 'evidence') {const file = bytes(`e${turn}`); act = {via: 'escrow', action: {kind: 'submitEvidence', milestoneId: project!.currentMilestoneId, evidenceHash: keccak256(file), evidenceURI: sim.publish(file)}};}
    if (view.form === 'invite') act = {via: 'review', action: {kind: 'proposeReview', projectId: id!, milestoneId: project!.currentMilestoneId, reviewer: PEOPLE.reviewer}} as Act;
    if (view.form === 'decide') act = {via: 'review', action: {kind: 'recordDecision', projectId: id!, reviewId: review!.reviewId, approved: random() < .5, rationaleHash: keccak256(bytes('r'))}} as Act;
    if (view.cancel && role === 'creator') act = view.cancel.act;
    if (view.form === 'choose' && sim.open().length) {sim.current = sim.open()[0].id; continue;}
    if (act) sim.execute(role, act);
    const total = [...ROLES.map(item => PEOPLE[item]), NEIGHBOUR, OTHER_REVIEWER, SIM.staking, SIM.coordinator, ...sim.chain.projectIds().map(item => sim.chain.escrowOf(item))].reduce((sum, who) => sum + sim.chain.balance(who), 0n);
    expect(total).toBe(sim.chain.supply);
  }
  return {seen, end: {now: sim.chain.now, block: sim.chain.block, projects: ROLES.map(role => sim.chain.projectIds().map(id => sim.world(role, id)))}};
}

describe('the simulated world behind the published beginner flow', () => {
  // Every seed is one independent life of several projects. Groups keep each test short on a busy machine.
  const groups = (total: number, size: number) => Array.from({length: total / size}, (_, i) => Array.from({length: size}, (_, j) => i * size + j + 1));
  const done = new Map<number, ReturnType<typeof walk>>();
  const walked = (seed: number) => {
    try {if (!done.has(seed)) done.set(seed, walk(seed)); return done.get(seed)!;}
    catch (error) {throw new Error(`seed ${seed}: ${error instanceof SimRevert ? error.reason : String(error)}`, {cause: error});}
  };
  it.each(groups(60, 10))('never offers a button that the contracts would refuse, and never loses a token: seeds %i, %i…', (...seeds) => {
    for (const seed of seeds) expect(walked(seed).seen.size).toBeGreaterThan(0);
  });
  it('visits every kind of step in those lives', () => {
    const seen = new Set([...Array(60).keys()].flatMap(index => [...walked(index + 1).seen]));
    expect([...seen].sort()).toEqual(expect.arrayContaining(['contributor:claimRefund', 'contributor:fund', 'contributor:track', 'creator:badge', 'creator:evidence', 'creator:withdraw', 'reviewer:accept', 'reviewer:missedDeadline', 'reviewer:reward']));
  });
  it.each(groups(20, 5))('ends in exactly the same state when the page is reloaded every few steps: seeds %i, %i…', (...seeds) => {
    for (const seed of seeds) expect(walk(seed, true).end, `seed ${seed}`).toEqual(walked(seed).end);
  });
});
