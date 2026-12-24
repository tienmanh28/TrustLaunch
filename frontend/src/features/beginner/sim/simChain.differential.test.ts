// @vitest-environment node
import {decodeErrorResult, encodeFunctionData, getAddress, keccak256, stringToHex, zeroHash, type Abi, type Address, type Hash, type Hex} from 'viem';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {ADDRESSES, person, startV2Chain, type V2Chain} from '../../../../browser/v2-chain';
import {readJson, ROOT} from '../../../../scripts/v2-common';
import {projectIdFor, type RegistryCreateInput} from '../../../blockchain/registry';
import {DAY, HOUR, SIM, SimChain, SimRevert} from './simChain';

/**
 * The page's own readers, loaded once per world. The RPC transport keeps the fetch it finds when it is imported, so each
 * copy talks to one Anvil only, whichever provider it means to ask. Nothing leaves this machine.
 */
async function readers(url: string) {
  const real = globalThis.fetch;
  vi.resetModules();
  globalThis.fetch = ((input: any, init?: RequestInit) => real(url, init ?? {method: 'POST', body: input.body, headers: input.headers, duplex: 'half'} as any)) as typeof fetch;
  try {
    const [config, gateway, review, reviewer] = await Promise.all([import('../../../blockchain/config'), import('../../../blockchain/gateway'), import('../../../blockchain/reviewGateway'), import('../../../blockchain/reviewerGateway')]);
    const registry = config.readRegistryConfig()!, staking = new reviewer.ReviewerGateway(config.readReviewerConfig()!);
    return {
      account: (who: Address, block: bigint) => staking.read(who, 0n, block),
      project: (escrow: Address, who: Address, block: bigint) => new gateway.SepoliaGateway(config.escrowConfigForProject(registry, escrow)).read(who, block),
      review: (id: Hash, who: Address, block: bigint) => review.readProjectReview(staking, id, who, block),
    };
  } finally {globalThis.fetch = real;}
}

/**
 * The simulator on the public site is only worth showing if it behaves like the contracts. Here the compiled v2
 * contracts run on a local Anvil next to the simulator. Both get the same random actions at the same second, good
 * and bad ones alike. After each action the outcome (or the revert reason) and every field the screens read must match.
 */
const M = 1_000_000n;
const abi = ['MockUSDC', 'ProjectRegistry', 'MilestoneEscrow', 'ReviewCoordinator', 'ReviewerStaking', 'CredentialNFT']
  .flatMap(name => readJson(`${ROOT}/contracts/out/${name}.sol/${name}.json`).abi as any[]);
const functions = abi.filter(item => item.type === 'function') as Abi;
const errors = [...new Map(abi.filter(item => item.type === 'error').map(item => [`${item.name}(${item.inputs.map((input: any) => input.type)})`, item])).values()] as Abi;
const [ann, bob, cam, dan, eve] = ['creator', 'backer', 'reviewer', 'reviewer two', 'stranger'].map(person);
const people = [ann, bob, cam, dan, eve];
/** The coordinator and the escrow report a failed token transfer in their own words; the simulator passes on the token's reason. */
const TOKEN_REASONS = new Set(['InsufficientAllowance', 'InsufficientBalance']);
const hash = (text: string) => keccak256(stringToHex(text));

interface Step {name: string; from: Address; to: Address; fn: string; args: unknown[]; sim: (sim: SimChain) => unknown}

function random(seed: number) {
  let state = seed >>> 0;
  const next = () => {state = state + 0x6d2b79f5 >>> 0; let t = state; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32;};
  return {next, pick: <T>(items: readonly T[]) => items[Math.floor(next() * items.length)], chance: (p: number) => next() < p};
}

class Pair {
  readonly sim: SimChain;
  readonly escrows = new Map<Hash, Address>();
  readonly done = new Map<string, number>(); readonly refused = new Map<string, number>();
  private ids = new Map<Hash, Hash>();
  constructor(readonly chain: V2Chain, readonly pages: Awaited<ReturnType<typeof readers>>, start: number) {this.sim = new SimChain(BigInt(start));}
  real(address: Address) {
    for (const [name, at] of Object.entries(SIM)) if (at === address) return ADDRESSES[name === 'token' ? 'usdc' : name as 'registry' | 'coordinator' | 'staking'];
    for (const [id, escrow] of this.escrows) if (this.sim.escrowOf(id).toLowerCase() === address.toLowerCase()) return escrow;
    return address;
  }
  /** Same project, but the reviews and proposals of the two worlds hash different addresses: they must map one to one. */
  private pair(sim: Hash, real: Hash) {
    if (sim === zeroHash || real === zeroHash) return sim === real;
    if (!this.ids.has(sim)) {if ([...this.ids.values()].includes(real)) return false; this.ids.set(sim, real);}
    return this.ids.get(sim) === real;
  }
  private translate(value: unknown, path: string, real: unknown): unknown {
    if (typeof value === 'string' && /(^|\.)(reviewId|openReview|openProposal|proposal\.id)$/.test(path)) return this.pair(value as Hash, real as Hash) ? real : value;
    if (typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value)) return this.real(value as Address).toLowerCase();
    if (Array.isArray(value)) return value.map((item, index) => this.translate(item, `${path}.${index}`, (real as any)?.[index]));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([name, item]) => item !== undefined && !IGNORED.has(name)).map(([name, item]) => [name, this.translate(item, `${path}.${name}`, (real as any)?.[name])]));
    return value;
  }
  private plain(value: unknown, like: unknown): unknown {
    if (typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value)) return value.toLowerCase();
    if (Array.isArray(value)) return value.map((item, index) => this.plain(item, (like as any)?.[index]));
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(like as object ?? value).filter(name => (value as any)[name] !== undefined).map(name => [name, this.plain((value as any)[name], (like as any)?.[name])]));
    return value;
  }
  private same(sim: unknown, real: unknown, where: string) {
    const mine = this.translate(sim, '', real);
    expect(mine, where).toEqual(this.plain(real, mine));
  }
  async run(step: Step, at: number) {
    let expected = 'ok';
    this.sim.now = BigInt(at);
    try {step.sim(this.sim);} catch (error) {if (!(error instanceof SimRevert)) throw error; expected = error.reason;}
    const {rpc, wake} = this.chain;
    await wake(step.from);
    await rpc('evm_setNextBlockTimestamp', [at]);
    const data = encodeFunctionData({abi: functions, functionName: step.fn, args: step.args});
    const tx = await rpc('eth_sendTransaction', [{from: step.from, to: step.to, data, gas: '0xe4e1c0'}]) as Hash;
    // Anvil answers before the block is mined.
    const soon = async <T>(ask: () => Promise<T>) => {for (let wait = 0; wait < 500; wait++) {const found = await ask().catch(() => undefined); if (found) return found; await new Promise(done => setTimeout(done, 3));} throw new Error(`${step.name}: not mined`);};
    const receipt = await soon(() => rpc('eth_getTransactionReceipt', [tx]));
    let actual = 'ok';
    if (receipt.status !== '0x1') {
      const output = ((await rpc('debug_traceTransaction', [tx, {tracer: 'callTracer'}])).output ?? '0x') as Hex;
      try {actual = decodeErrorResult({abi: errors, data: output}).errorName;} catch {actual = `unknown ${output.slice(0, 10)}`;}
    }
    if (TOKEN_REASONS.has(expected) && actual === 'TokenCallFailed') actual = expected;
    expect(`${step.name}: ${expected}`, `outcome of ${step.name} by ${people.indexOf(step.from)} at ${at}`).toBe(`${step.name}: ${actual}`);
    const tally = actual === 'ok' ? this.done : this.refused, name = actual === 'ok' ? step.name : `${step.name}:${actual}`;
    tally.set(name, (tally.get(name) ?? 0) + 1);
    return actual === 'ok';
  }
  /** Reads the contracts through the same gateways as the pages, so the comparison covers what people see. */
  async compare(ids: readonly Hash[], viewer: Address, where: string) {
    const block = await this.chain.client.getBlockNumber({cacheTime: 0});
    this.same(this.sim.accountSnapshot(viewer), await this.pages.account(viewer, block), `${where}: account`);
    await Promise.all(ids.map(async id => {
      const escrow = this.escrows.get(id)!;
      const [state, review] = await Promise.all([this.pages.project(escrow, viewer, block), this.pages.review(id, viewer, block)]);
      this.same(this.sim.projectSnapshot(id, viewer), state, `${where}: project`);
      this.same(this.sim.reviewSnapshot(id, viewer), review, `${where}: review`);
    }));
    const holders = [...people, viewer, SIM.coordinator, SIM.staking, ...ids.map(id => this.sim.escrowOf(id))];
    const balances = await Promise.all(holders.map(who => this.chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [this.real(who)])));
    expect(holders.map(who => this.sim.balance(who)), `${where}: balances`).toEqual(balances);
    expect(this.sim.supply, `${where}: supply`).toBe(await this.chain.read<bigint>(ADDRESSES.usdc, 'totalSupply'));
  }
  async create(from: Address, input: RegistryCreateInput, at: number) {
    const id = projectIdFor(from, input.slug);
    const ok = await this.run({name: 'createProject', from, to: ADDRESSES.registry, fn: 'createProject', args: [{...input, reviewer: this.real(input.reviewer)}], sim: sim => sim.createProject(from, input)}, at);
    if (ok) this.escrows.set(id, getAddress((await this.chain.read<{escrow: Address}>(ADDRESSES.registry, 'getProject', [id])).escrow));
    return ok ? id : undefined;
  }
  /** The real ids of the open proposal and review, or a made-up one when there is none. */
  async open(id: Hash) {
    const [project, proposal] = await Promise.all([this.chain.read(ADDRESSES.coordinator, 'getProject', [id]), this.chain.read(ADDRESSES.coordinator, 'getProposal', [id])]);
    return {proposal: proposal.id as Hash, review: project.openReview as Hash};
  }
}
/** Block numbers and hashes differ by construction; ETH is not simulated. */
const IGNORED = new Set(['blockNumber', 'blockHash', 'accountEthBalance', 'currentReviewState', 'proposalCloseReason']);

/** One random action. Most are plausible at this moment; some are by the wrong person, too early, too late or too much. */
async function choose(pair: Pair, r: ReturnType<typeof random>, id: Hash, backer: Address, n: number): Promise<Step> {
  const {sim} = pair, state = sim.projectSnapshot(id), review = sim.reviewSnapshot(id), escrow = pair.escrows.get(id)!;
  const any = r.pick([...people, backer]), creator = r.chance(.93) ? ann : any, reviewer = r.pick([cam, cam, dan]), milestoneId = r.chance(.95) ? state.currentMilestoneId : state.currentMilestoneId + 1n;
  const {coordinator, staking, usdc, nft} = ADDRESSES;
  const step = (name: string, from: Address, to: Address, args: unknown[], run: Step['sim'], fn = name): Step => ({name, from, to, fn, args, sim: run});
  const amount = r.pick([10n, 50n, 100n, 250n, 400n]) * M;
  const approve = (from: Address, spender: Address, value: bigint) => step('approve', from, usdc, [pair.real(spender), value], s => s.approve(from, spender, value));
  const submit = () => {const evidence = r.chance(.03) ? zeroHash : hash(`evidence ${n}`), uri = r.chance(.03) ? 'x'.repeat(257) : `ipfs://evidence-${n}`;
    return step('submitEvidence', creator, escrow, [milestoneId, evidence, uri], s => s.submitEvidence(creator, id, milestoneId, evidence, uri));};
  const contribute = () => {const left = state.fundingGoal - state.totalContributed, value = r.chance(.5) && left > 0n ? left : amount;
    const from = r.chance(.85) ? backer : bob; return step('contribute', from, escrow, [value], s => s.contribute(from, id, value));};
  const others = [
    () => step('faucet', any, usdc, [], s => s.faucet(any)),
    () => approve(ann, SIM.coordinator, r.pick([60n, 1_000n]) * M), () => approve(r.chance(.85) ? backer : bob, sim.escrowOf(id), 10_000n * M), () => approve(reviewer, SIM.staking, 10_000n * M),
    () => step('stake', reviewer, staking, [amount], s => s.stake(reviewer, amount)),
    () => step('requestWithdraw', reviewer, staking, [amount], s => s.requestWithdraw(reviewer, amount)),
    () => step('cancelWithdraw', reviewer, staking, [], s => s.cancelWithdraw(reviewer)),
    () => step('withdrawStake', reviewer, staking, [], s => s.withdrawStake(reviewer), 'withdraw'),
    () => step('claimSlashCredit', creator, staking, [], s => s.claimSlashCredit(creator)),
    () => step('claimRewards', reviewer, coordinator, [], s => s.claimRewards(reviewer)),
    () => step('registerProject', creator, coordinator, [id], s => s.registerProject(creator, id)),
    contribute, submit,
    () => step('activate', any, escrow, [], s => s.activate(any, id), 'activateProject'),
    () => step('triggerFundingRefund', any, escrow, [], s => s.triggerFundingRefund(any, id)),
    () => step('processTimeout', any, escrow, [milestoneId], s => s.processTimeout(any, id, milestoneId), 'processMilestoneTimeout'),
    () => step('finalize', any, escrow, [milestoneId], s => s.finalize(any, id, milestoneId), 'finalizeMilestone'),
    () => step('withdrawReleased', creator, escrow, [], s => s.withdrawReleased(creator, id), 'withdrawReleasedFunds'),
    () => step('claimRefund', any, escrow, [], s => s.claimRefund(any, id)),
    () => step('closeProjectBudget', any, coordinator, [id], s => s.closeProjectBudget(any, id)),
    () => step('claimProjectRefund', creator, coordinator, [id], s => s.claimProjectRefund(creator, id)),
    () => step('issue', any, nft, [id], s => s.issue(any, id)),
    () => {const who = r.chance(.92) ? reviewer : r.pick([ann, SIM.coordinator]); return step('proposeReview', creator, coordinator, [id, milestoneId, pair.real(who)], s => s.proposeReview(creator, id, milestoneId, who));},
  ];
  const {project, proposal} = review, open = await pair.open(id);
  const lifecycle: (() => Step)[] = [];
  if (!project.exists) lifecycle.push(others[1], others[10]);
  else if (state.projectState === 0) lifecycle.push(...state.totalContributed === state.fundingGoal ? sim.now > state.activationDeadline! ? [others[14]] : [others[13]] : sim.now > state.fundingDeadline ? [others[14]] : sim.allowance(backer, sim.escrowOf(id)) ? [contribute, contribute, others[2]] : [others[2]]);
  if (state.projectState === 1) {
    const m = state.milestones[Number(state.currentMilestoneId)], status = m.state;
    const late = sim.now > (status === 1 ? m.submissionDeadline : status === 2 ? m.reviewDeadline - (project.openReview === zeroHash ? DAY : 0n) : status === 4 ? m.retryDeadline : sim.now);
    if (late && project.openReview === zeroHash) lifecycle.push(others[15], others[15], others[15]);
    if (!late && (status === 1 || status === 4)) lifecycle.push(submit, submit, submit);
    if (status === 3) lifecycle.push(others[16], others[16]);
    if (!late && status === 2 && project.openProposal === zeroHash && project.openReview === zeroHash) lifecycle.push(others[22], others[22], others[22]);
    if (proposal.open) {
      const who = proposal.proposedReviewer, funds = sim.accountSnapshot(who);
      if (funds.available < 100n * M) lifecycle.push(...funds.allowance < 100n * M ? [() => approve(who, SIM.staking, 10_000n * M)] : funds.balance < 100n * M ? [() => step('faucet', who, usdc, [], s => s.faucet(who))] : [() => step('stake', who, staking, [100n * M], s => s.stake(who, 100n * M))]);
      const from = r.chance(.9) ? proposal.proposedReviewer : any;
      const accept = () => step('acceptReview', from, coordinator, [open.proposal], s => s.acceptReview(from, id));
      const expire = () => step('expireProposal', any, coordinator, [open.proposal], s => s.expireProposal(any, id));
      lifecycle.push(...sim.now > proposal.acceptBy ? [expire, expire, accept] : [accept, accept, accept, accept, accept, expire, () => step('cancelProposal', creator, coordinator, [open.proposal], s => s.cancelProposal(creator, id))]);
    }
    if (project.openReview !== zeroHash) {
      const from = r.chance(.92) ? review.review.assignedReviewer : any, approved = r.chance(.7), why = r.chance(.95) ? hash(`why ${n}`) : zeroHash;
      const decide = () => step('recordDecision', from, coordinator, [open.review, approved, why], s => s.recordDecision(from, id, approved, why));
      const settle = () => step('settleTimeout', any, coordinator, [open.review], s => s.settleTimeout(any, id));
      lifecycle.push(...sim.now > review.review.snapshot.deadline ? [settle, settle, decide, others[15]] : [decide, decide, decide, settle]);
    }
  }
  if (state.projectState >= 2 && project.exists) lifecycle.push(project.closed ? others[20] : others[19]);
  if (state.projectState === 2) lifecycle.push(() => step('claimRefund', backer, escrow, [], s => s.claimRefund(backer, id)));
  if (state.projectState === 3) lifecycle.push(others[17], others[21]);
  if (sim.accountSnapshot(cam).rewardAvailable) lifecycle.push(() => step('claimRewards', cam, coordinator, [], s => s.claimRewards(cam)));
  return r.pick(lifecycle.length && r.chance(.78) ? lifecycle : others)();
}

const SEEDS = [1, 2, 3, 4], STEPS = 170;
const ACTIONS = ['faucet', 'approve', 'createProject', 'registerProject', 'contribute', 'activate', 'triggerFundingRefund', 'submitEvidence', 'processTimeout', 'finalize', 'withdrawReleased', 'claimRefund', 'stake', 'requestWithdraw',
  'cancelWithdraw', 'withdrawStake', 'claimSlashCredit', 'proposeReview', 'cancelProposal', 'expireProposal', 'acceptReview', 'recordDecision', 'settleTimeout', 'claimRewards', 'closeProjectBudget', 'claimProjectRefund', 'issue'];
const worlds: Pair[] = [];

/** Mostly minutes pass. Now and then the clock lands right before, on or right after the next deadline, or days go by. */
function tick(pair: Pair, r: ReturnType<typeof random>, id: Hash, at: number) {
  const state = pair.sim.projectSnapshot(id);
  if (r.chance(state.projectState === 0 ? .97 : .9)) return at + 1 + Math.floor(r.next() * Number(HOUR));
  const {proposal} = pair.sim.reviewSnapshot(id), m = state.milestones[Number(state.currentMilestoneId)];
  const next = [state.fundingDeadline, state.activationDeadline!, m.submissionDeadline, m.reviewDeadline, m.retryDeadline, proposal.acceptBy, pair.sim.accountSnapshot(cam).readyAt].map(Number).filter(time => time > at + 1);
  return next.length && r.chance(.75) ? Math.min(...next) + r.pick([-1, 0, 1]) : at + Number(r.pick([DAY, 2n * DAY, 8n * DAY]));
}
describe('the simulator and the compiled v2 contracts agree', () => {
  const chains: V2Chain[] = [];
  beforeAll(async () => {
    chains.push(...await Promise.all([...SEEDS, 'edges'].map(() => startV2Chain())));
    for (const chain of chains) worlds.push(new Pair(chain, await readers(chain.url), await chain.now() + 60));
  }, 60_000);
  afterAll(() => {for (const chain of chains) chain.stop();});

  it.concurrent.each(SEEDS.map((seed, index) => [seed, index]))('random life %i', async (seed, index) => {
    const r = random(seed), pair = worlds[index], ids: Hash[] = [];
    let at = Number(pair.sim.now);
    const input = (slug: string, milestones: number, goal: bigint, days: bigint): RegistryCreateInput => {
      const deadline = BigInt(at) + days * DAY;
      return {slug, reviewer: SIM.coordinator, fundingGoal: goal * BigInt(milestones), fundingDeadline: deadline, reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, metadataHash: hash(slug), metadataURI: `ipfs://${slug}`,
        milestones: Array.from({length: milestones}, (_, i) => ({allocation: goal, submissionDeadline: deadline + BigInt(8 + i * 7) * DAY, criteriaHash: hash(`${slug} ${i}`)}))};
    };
    const faucet = (who: Address) => pair.run({name: 'faucet', from: who, to: ADDRESSES.usdc, fn: 'faucet', args: [], sim: s => s.faucet(who)}, at += 1);
    for (const who of people) await faucet(who);
    // Half of the worlds start with a reviewer who can take several reviews at once; in the others everyone starts from nothing.
    if (seed % 2 === 0) {
      await pair.run({name: 'approve', from: cam, to: ADDRESSES.usdc, fn: 'approve', args: [ADDRESSES.staking, 1_000n * M], sim: s => s.approve(cam, SIM.staking, 1_000n * M)}, at += 1);
      await pair.run({name: 'stake', from: cam, to: ADDRESSES.staking, fn: 'stake', args: [350n * M], sim: s => s.stake(cam, 350n * M)}, at += 1);
    }
    for (let lives = 0, n = 0; n < STEPS;) {
      // Two projects at a time, so that reviewers run out of slots and the money of one never shows up in the other.
      const backer = person(`backer ${seed} ${lives}`); await faucet(backer);
      ids.length = 0;
      for (let i = 0; i < 2; i++) {const id = await pair.create(ann, input(`life-${seed}-${lives++}`, 1 + Math.floor(r.next() * 3), r.pick([60n, 100n]) * M, r.pick([5n, 14n])), at += 1); if (id) ids.push(id);}
      expect(ids).toHaveLength(2);
      const over = (id: Hash) => {const {project} = pair.sim.reviewSnapshot(id); return pair.sim.projectSnapshot(id).projectState >= 2 && project.closed && !project.refundable;};
      for (let k = 0, rest = 12; k < 90 && n < STEPS && rest; k++, n++) {
        if (ids.every(over)) rest--; // a few more actions on finished projects, then on to the next two
        const id = r.pick(ids), step = await choose(pair, r, id, backer, n);
        await pair.run(step, at = tick(pair, r, id, at));
        await pair.compare(k % 10 ? [id] : ids, r.pick([...people, backer]), `seed ${seed}, action ${n} (${step.name})`);
      }
    }
  }, 180_000);

  it.concurrent('every deadline holds to the second', async () => {
    const pair = worlds[SEEDS.length], {sim, chain} = pair, {usdc, staking, coordinator} = ADDRESSES;
    let at = Number(sim.now), lives = 0;
    const act = (from: Address, to: Address, fn: string, args: unknown[], run: Step['sim'], when = at + 1) => pair.run({name: fn, from, to, fn, args, sim: run}, at = when);
    const grant = async (from: Address, spender: Address) => {await act(from, usdc, 'approve', [pair.real(spender), 10n ** 12n], s => s.approve(from, spender, 10n ** 12n));};
    for (const who of [ann, bob, cam]) await act(who, usdc, 'faucet', [], s => s.faucet(who));
    await grant(ann, SIM.coordinator); await grant(cam, SIM.staking); await act(cam, staking, 'stake', [800n * M], s => s.stake(cam, 800n * M));
    /** A new project brought to the wanted point, with the actions that depend on time. */
    const bring = async (point: 'new' | 'full' | 'active' | 'submitted' | 'proposed' | 'reviewing' | 'rejected') => {
      const slug = `edge-${lives++}`, deadline = BigInt(at) + 5n * DAY;
      const id = (await pair.create(ann, {slug, reviewer: SIM.coordinator, fundingGoal: M, fundingDeadline: deadline, reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, metadataHash: hash(slug), metadataURI: 'ipfs://edge',
        milestones: [{allocation: M, submissionDeadline: deadline + 8n * DAY, criteriaHash: hash('c')}]}, at += 1))!, escrow = pair.escrows.get(id)!;
      await grant(bob, sim.escrowOf(id)); await act(ann, coordinator, 'registerProject', [id], s => s.registerProject(ann, id));
      const open = await pair.open(id), state = () => sim.projectSnapshot(id), milestone = () => state().milestones[0];
      const go = {
        contribute: (when?: number) => act(bob, escrow, 'contribute', [M], s => s.contribute(bob, id, M), when), activate: (when?: number) => act(eve, escrow, 'activateProject', [], s => s.activate(eve, id), when),
        refund: (when?: number) => act(eve, escrow, 'triggerFundingRefund', [], s => s.triggerFundingRefund(eve, id), when), submit: (when?: number) => act(ann, escrow, 'submitEvidence', [0n, hash('e'), 'ipfs://e'], s => s.submitEvidence(ann, id, 0n, hash('e'), 'ipfs://e'), when),
        timeout: (when?: number) => act(eve, escrow, 'processMilestoneTimeout', [0n], s => s.processTimeout(eve, id, 0n), when),
        propose: async (when?: number) => {const ok = await act(ann, coordinator, 'proposeReview', [id, 0n, cam], s => s.proposeReview(ann, id, 0n, cam), when); Object.assign(open, await pair.open(id)); return ok;},
        accept: async (when?: number) => {const ok = await act(cam, coordinator, 'acceptReview', [open.proposal], s => s.acceptReview(cam, id), when); Object.assign(open, await pair.open(id)); return ok;},
        expire: (when?: number) => act(eve, coordinator, 'expireProposal', [open.proposal], s => s.expireProposal(eve, id), when),
        decide: (when?: number, yes = true) => act(cam, coordinator, 'recordDecision', [open.review, yes, hash('w')], s => s.recordDecision(cam, id, yes, hash('w')), when),
        settle: (when?: number) => act(eve, coordinator, 'settleTimeout', [open.review], s => s.settleTimeout(eve, id), when),
      };
      const path = [['full', go.contribute], ['active', go.activate], ['submitted', go.submit], ['proposed', go.propose], ['reviewing', go.accept], ['rejected', () => go.decide(undefined, false)]] as const;
      const until = point === 'new' ? 0 : path.findIndex(([name]) => name === point) + 1;
      for (const [name, run] of path.slice(0, until)) expect(await run(), name).toBe(true);
      return {id, go, state, milestone, review: () => sim.reviewSnapshot(id)};
    };
    type Life = Awaited<ReturnType<typeof bring>>;
    /** What, from where, at which moment, and whether it works one second before, exactly then and one second after. */
    const edges: [string, Parameters<typeof bring>[0], (life: Life) => bigint, (life: Life, when: number) => Promise<boolean>, string][] = [
      ['contribute', 'new', life => life.state().fundingDeadline, (life, when) => life.go.contribute(when), 'yes yes no'],
      ['give up funding', 'new', life => life.state().fundingDeadline, (life, when) => life.go.refund(when), 'no no yes'],
      ['activate', 'full', life => life.state().activationDeadline!, (life, when) => life.go.activate(when), 'yes yes no'],
      ['give up activation', 'full', life => life.state().activationDeadline!, (life, when) => life.go.refund(when), 'no no yes'],
      ['submit', 'active', life => life.milestone().submissionDeadline, (life, when) => life.go.submit(when), 'yes yes no'],
      ['no evidence came', 'active', life => life.milestone().submissionDeadline, (life, when) => life.go.timeout(when), 'no no yes'],
      ['propose', 'submitted', life => life.milestone().reviewDeadline - DAY, (life, when) => life.go.propose(when), 'yes yes no'],
      ['nobody reviewed', 'submitted', life => life.milestone().reviewDeadline, (life, when) => life.go.timeout(when), 'no no yes'],
      ['accept', 'proposed', life => life.review().proposal.acceptBy, (life, when) => life.go.accept(when), 'yes yes no'],
      ['invitation expires', 'proposed', life => life.review().proposal.acceptBy, (life, when) => life.go.expire(when), 'no no yes'],
      ['decide', 'reviewing', life => life.milestone().reviewDeadline, (life, when) => life.go.decide(when), 'yes yes no'],
      ['reviewer too late', 'reviewing', life => life.milestone().reviewDeadline, (life, when) => life.go.settle(when), 'no no yes'],
      ['submit again', 'rejected', life => life.milestone().retryDeadline, (life, when) => life.go.submit(when), 'yes yes no'],
      ['no second evidence', 'rejected', life => life.milestone().retryDeadline, (life, when) => life.go.timeout(when), 'no no yes'],
    ];
    for (const [name, point, deadline, run, expected] of edges) {
      const seen: string[] = [];
      for (const offset of [-1, 0, 1]) {
        const life = await bring(point); seen.push(await run(life, Number(deadline(life)) + offset) ? 'yes' : 'no');
        await pair.compare([life.id], cam, `${name} ${offset}`);
        // Frees the reviewer's slot, so that four open reviews never pile up.
        if (life.review().project.openReview !== zeroHash) await life.go.settle(Math.max(at, Number(life.milestone().reviewDeadline)) + 1);
      }
      expect(seen.join(' '), name).toBe(expected);
    }
    for (const [offset, expected] of [[-1, false], [0, true]] as const) {
      await act(cam, staking, 'requestWithdraw', [M], s => s.requestWithdraw(cam, M));
      expect(await act(cam, staking, 'withdraw', [], s => s.withdrawStake(cam), Number(sim.accountSnapshot(cam).readyAt) + offset)).toBe(expected);
      if (!expected) await act(cam, staking, 'cancelWithdraw', [], s => s.cancelWithdraw(cam));
    }
    expect(await act(dan, usdc, 'faucet', [], s => s.faucet(dan))).toBe(true); const next = at + Number(DAY);
    expect(await act(dan, usdc, 'faucet', [], s => s.faucet(dan), next - 1)).toBe(false); expect(await act(dan, usdc, 'faucet', [], s => s.faucet(dan), next)).toBe(true);
    await pair.compare([], cam, 'the end'); expect(await chain.now()).toBe(at);
  }, 180_000);

  it('refuses the same impossible schedules', async () => {
    const chain = chains[0], pair = worlds[0], now = await chain.now() + 60;
    const base = (): RegistryCreateInput => ({slug: 'schedule', reviewer: SIM.coordinator, fundingGoal: 10n * M, fundingDeadline: BigInt(now) + 7n * DAY, reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, metadataHash: hash('m'), metadataURI: 'ipfs://m',
      milestones: [{allocation: 10n * M, submissionDeadline: BigInt(now) + 15n * DAY, criteriaHash: hash('c')}]});
    const two = (gap: bigint) => {const b = base(); return {...b, fundingGoal: 20n * M, milestones: [b.milestones[0], {...b.milestones[0], submissionDeadline: b.milestones[0].submissionDeadline + gap}]};};
    const cases: [string, RegistryCreateInput][] = [
      ['one second too early', {...base(), milestones: [{...base().milestones[0], submissionDeadline: BigInt(now) + 15n * DAY - 1n}]}],
      ['second milestone too close', two(7n * DAY - 1n)], ['funding too long', {...base(), fundingDeadline: BigInt(now) + 90n * DAY + 60n, milestones: [{...base().milestones[0], submissionDeadline: BigInt(now) + 120n * DAY}]}],
      ['two years and more', two(720n * DAY)], ['amounts do not add up', {...base(), fundingGoal: 11n * M}], ['nothing for a milestone', {...two(7n * DAY), milestones: [base().milestones[0], {...two(7n * DAY).milestones[1], allocation: 0n}]}],
      ['already over', {...base(), fundingDeadline: BigInt(now)}], ['own reviewer', {...base(), reviewer: ann}], ['exactly long enough', base()], ['the same name again', base()]];
    let at = now;
    for (const [name, input] of cases) {
      const before = pair.done.get('createProject') ?? 0; let ok = true;
      try {ok = !!await pair.create(ann, input, at);} catch (error) {throw new Error(`${name}: ${(error as Error).message}`);}
      expect(ok, name).toBe(name === 'exactly long enough'); expect(pair.done.get('createProject') ?? 0, name).toBe(before + (ok ? 1 : 0));
      at = await chain.now();
    }
  }, 60_000);

  it('saw every action succeed and every kind of refusal that matters', () => {
    const all = (key: 'done' | 'refused') => {const sum = new Map<string, number>(); for (const pair of worlds) for (const [name, n] of pair[key]) sum.set(name, (sum.get(name) ?? 0) + n); return sum;};
    const done = all('done'), refused = all('refused');
    if (process.env.SIM_COVERAGE) console.log(JSON.stringify([...done]), JSON.stringify([...refused]));
    expect(ACTIONS.filter(name => !done.get(name))).toEqual([]);
    expect(refused.size).toBeGreaterThan(40);
  });
});
