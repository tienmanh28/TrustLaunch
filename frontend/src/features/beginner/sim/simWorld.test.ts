import {describe, expect, it} from 'vitest';
import {keccak256, parseUnits, type Address} from 'viem';
import {currentTask, moneyCells, taskView} from '../steps';
import type {Act, Role} from '../types';
import {SIM, SimRevert} from './simChain';
import {PEOPLE, SimWorld} from './simWorld';

const ROLES: Role[] = ['creator', 'contributor', 'reviewer'], NEIGHBOUR: Address = '0x9090909090909090909090909090909090909090';
const rng = (seed: number) => () => {seed = seed * 1_103_515_245 + 12_345 & 0x7fffffff; return seed / 0x7fffffff;};
const draft = (milestones: number) => ({title: 'Dự án thử', description: 'Mô tả đủ dài.', fundingDays: 7, milestones: Array.from({length: milestones}, (_, index) => ({criteria: `Việc ${index + 1} đã xong.`, amount: '60', days: 14}))});

/** Walks the published simulation the way visitors do: any role, any offered button, in any order. */
function walk(seed: number) {
  const random = rng(seed), sim = new SimWorld(1_800_000_000n), seen = new Set<string>();
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const bytes = (text: string) => new TextEncoder().encode(text);
  for (let turn = 0; turn < 90; turn++) {
    const role = pick(ROLES), leaving = role === 'reviewer' && random() < .2;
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
    if (helpers.length && (view.wait || random() < .3)) {pick(helpers).run(); continue;}
    let act: Act | undefined = view.act;
    if (view.form === 'create') act = {via: 'create', draft: draft(random() < .4 ? 2 : 1), uri: sim.publish(bytes(`p${seed}${turn}`))};
    const {project, review} = world;
    if (view.form === 'evidence') {const file = bytes(`e${turn}`); act = {via: 'escrow', action: {kind: 'submitEvidence', milestoneId: project!.currentMilestoneId, evidenceHash: keccak256(file), evidenceURI: sim.publish(file)}};}
    if (view.form === 'invite') act = {via: 'review', action: {kind: 'proposeReview', projectId: id!, milestoneId: project!.currentMilestoneId, reviewer: PEOPLE.reviewer}} as Act;
    if (view.form === 'decide') act = {via: 'review', action: {kind: 'recordDecision', projectId: id!, reviewId: review!.reviewId, approved: random() < .5, rationaleHash: keccak256(bytes('r'))}} as Act;
    if (view.form === 'choose' && sim.open().length) {sim.current = sim.open()[0].id; continue;}
    if (act) sim.execute(role, act);
    const total = [...ROLES.map(item => PEOPLE[item]), NEIGHBOUR, SIM.staking, SIM.coordinator, ...sim.chain.projectIds().map(item => sim.chain.escrowOf(item))].reduce((sum, who) => sum + sim.chain.balance(who), 0n);
    expect(total).toBe(sim.chain.supply);
  }
  return seen;
}

describe('the simulated world behind the published beginner flow', () => {
  it('never offers a button that the contracts would refuse, and never loses a token', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      try {for (const item of walk(seed)) seen.add(item);} catch (error) {throw new Error(`seed ${seed}: ${error instanceof SimRevert ? error.reason : String(error)}`, {cause: error});}
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining(['contributor:claimRefund', 'contributor:fund', 'contributor:track', 'creator:badge', 'creator:evidence', 'creator:withdraw', 'reviewer:accept', 'reviewer:missedDeadline', 'reviewer:reward']));
  });
});
