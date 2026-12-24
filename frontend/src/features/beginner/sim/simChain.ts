import {encodeAbiParameters, keccak256, stringToHex, zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import type {OnchainMilestone, OnchainSnapshot} from '../../../blockchain/types';
import type {AttemptSnapshot, CoordinatorProject, ProjectReviewSnapshot, ReviewProposal, ReviewRecord} from '../../../blockchain/reviewModel';
import type {ReviewerSnapshot} from '../../../blockchain/reviewerModel';
import {projectIdFor, type RegistryCreateInput} from '../../../blockchain/registry';
import {V2_LIMITS, activationDeadlineFor, minimumFirstMilestoneDeadline, minimumNextMilestoneDeadline} from '../../../blockchain/v2Rules';

/**
 * In-memory copy of the v2 contracts' rules, for the public website, which never signs anything.
 * `simChain.differential.test.ts` replays the same random actions here and on the real contracts and compares every
 * field after each one, so a rule changed on one side only fails the test.
 */
export const HOUR = 3_600n, DAY = 86_400n;
const REVIEW = 172_800n, WINDOW = 86_400n, REWARD = 10_000_000n, BOND = 100_000_000n, SLASH = 10_000_000n;
const FAUCET = 1_000_000_000n, FAUCET_CAP = 10_000_000_000n;
export const SIM = {
  registry: '0x5100000000000000000000000000000000000001', coordinator: '0x5100000000000000000000000000000000000002',
  staking: '0x5100000000000000000000000000000000000003', token: '0x5100000000000000000000000000000000000004',
} as const satisfies Record<string, Address>;

export class SimRevert extends Error {constructor(readonly reason: string) {super(reason); this.name = 'SimRevert';}}
const need = (ok: boolean, reason: string) => {if (!ok) throw new SimRevert(reason);};

interface Project {
  id: Hash; input: RegistryCreateInput; creator: Address; escrow: Address;
  state: number; current: number; contributed: bigint; released: bigint; withdrawable: bigint; withdrawn: bigint;
  pool: bigint; principal: bigint; refunded: bigint; milestones: OnchainMilestone[];
  contributions: Map<string, bigint>; claimed: Set<string>;
  budget?: CoordinatorProject; proposal: ReviewProposal; closeReason?: number; badge: boolean;
}
interface Stake {principal: bigint; locked: bigint; pending: bigint; readyAt: bigint; active: bigint}
type Lock = [Address, Address, number, boolean];
const noSnapshot: AttemptSnapshot = {projectId: zeroHash, milestoneId: 0n, attempt: 0, evidenceHash: zeroHash, criteriaHash: zeroHash, deadline: 0n};
const key = (address: string) => address.toLowerCase();
const same = (a: string, b: string) => key(a) === key(b);

export class SimChain {
  block = 1n;
  private balances = new Map<string, bigint>();
  private allowances = new Map<string, bigint>();
  private faucets = new Map<string, {minted: bigint; last: bigint}>();
  private stakes = new Map<string, Stake>();
  private rewards = new Map<string, bigint>();
  private slashes = new Map<string, bigint>();
  private projects = new Map<Hash, Project>();
  private reviews = new Map<Hash, ReviewRecord & {attempt: number; milestoneId: bigint; projectId: Hash}>();
  private locks = new Map<Hash, Lock>();
  private nonces = new Map<Hash, bigint>();
  constructor(public now: bigint, private readonly chainId = 11155111) {}

  /** Runs one transaction: a revert leaves no trace, exactly as on chain. */
  private tx<T>(run: () => T): T {
    const result = run();
    ++this.block;
    return result;
  }
  warp(seconds: bigint) {need(seconds >= 0n, 'InvalidTime'); this.now += seconds; ++this.block;}
  supply = 0n;
  projectIds() {return [...this.projects.keys()];}
  /** Not a contract function: hands test tokens to the extra people who fund a simulated project. */
  gift(to: Address, amount: bigint) {this.balances.set(key(to), this.balance(to) + amount); this.supply += amount; ++this.block;}
  balance(account: string) {return this.balances.get(key(account)) ?? 0n;}
  allowance(owner: string, spender: string) {return this.allowances.get(`${key(owner)}:${key(spender)}`) ?? 0n;}
  escrowOf(id: Hash) {return this.project(id).escrow;}
  inputOf(id: Hash) {return this.project(id).input;}
  private project(id: Hash): Project {const p = this.projects.get(id); if (!p) throw new SimRevert('UnknownProject'); return p;}
  private stakeOf(account: string): Stake {
    const found = this.stakes.get(key(account)) ?? {principal: 0n, locked: 0n, pending: 0n, readyAt: 0n, active: 0n};
    this.stakes.set(key(account), found);
    return found;
  }
  private move(from: string, to: string, amount: bigint) {
    need(this.balance(from) >= amount, 'InsufficientBalance');
    this.balances.set(key(from), this.balance(from) - amount);
    this.balances.set(key(to), this.balance(to) + amount);
  }
  private canPull(from: string, to: string, amount: bigint) {
    need(this.allowance(from, to) >= amount, 'InsufficientAllowance');
    need(this.balance(from) >= amount, 'InsufficientBalance');
  }
  private pull(from: string, to: string, amount: bigint) {
    this.canPull(from, to, amount);
    this.move(from, to, amount);
    this.allowances.set(`${key(from)}:${key(to)}`, this.allowance(from, to) - amount);
  }

  // MockUSDC
  faucet(from: Address) {return this.tx(() => {
    const state = this.faucets.get(key(from)) ?? {minted: 0n, last: 0n};
    need(state.minted < FAUCET_CAP, 'FaucetCapReached');
    need(state.last === 0n || this.now >= state.last + DAY, 'FaucetCooldownActive');
    const amount = FAUCET < FAUCET_CAP - state.minted ? FAUCET : FAUCET_CAP - state.minted;
    this.faucets.set(key(from), {minted: state.minted + amount, last: this.now});
    this.balances.set(key(from), this.balance(from) + amount); this.supply += amount;
    return amount;
  });}
  approve(from: Address, spender: Address, amount: bigint) {return this.tx(() => {this.allowances.set(`${key(from)}:${key(spender)}`, amount);});}

  // ProjectRegistry and the MilestoneEscrow constructor
  createProject(from: Address, input: RegistryCreateInput): Hash {return this.tx(() => {
    const id = projectIdFor(from, input.slug);
    need(!this.projects.has(id), 'DuplicateProject');
    need(!same(from, input.reviewer), 'InvalidRoleConfiguration');
    // Same checks in the same order as the MilestoneEscrow constructor, so the first problem reported is the same one.
    need(input.fundingGoal > 0n && input.fundingDeadline > this.now && input.milestones.length > 0, 'InvalidFundingConfiguration');
    need(input.fundingDeadline <= this.now + V2_LIMITS.MAX_FUNDING_DURATION, 'FundingDurationTooLong');
    need(same(input.reviewer, SIM.coordinator) && input.reviewPeriod === REVIEW && input.retryPeriod === REVIEW, 'UnsupportedCoordinatorTerms');
    let previous = activationDeadlineFor(input.fundingDeadline);
    for (const [index, item] of input.milestones.entries()) {
      need(item.allocation > 0n && item.criteriaHash !== zeroHash && item.submissionDeadline > previous, 'InvalidMilestoneConfiguration');
      need(item.submissionDeadline >= (index ? minimumNextMilestoneDeadline(previous, REVIEW, REVIEW) : minimumFirstMilestoneDeadline(input.fundingDeadline)), 'DeadlineSpacingTooShort');
      previous = item.submissionDeadline;
    }
    need(previous <= this.now + V2_LIMITS.MAX_PROJECT_DURATION, 'ProjectDurationTooLong');
    need(input.milestones.reduce((sum, item) => sum + item.allocation, 0n) === input.fundingGoal, 'InvalidFundingConfiguration');
    const escrow = `0x${keccak256(id).slice(-40)}` as Address;
    this.projects.set(id, {id, input, creator: from, escrow, state: 0, current: 0, contributed: 0n, released: 0n, withdrawable: 0n, withdrawn: 0n,
      pool: 0n, principal: 0n, refunded: 0n, contributions: new Map(), claimed: new Set(), badge: false,
      milestones: input.milestones.map(item => ({...item, reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, evidenceHash: zeroHash, evidenceURI: '', state: 0})),
      proposal: {exists: false, open: false, id: zeroHash, reviewId: zeroHash, proposedReviewer: zeroAddress, nonce: 0n, acceptBy: 0n, snapshot: noSnapshot}});
    return id;
  });}

  // MilestoneEscrow
  contribute(from: Address, id: Hash, amount: bigint) {return this.tx(() => {
    const p = this.project(id);
    need(p.state === 0, 'InvalidProjectState');
    need(this.now <= p.input.fundingDeadline, 'FundingClosed');
    need(p.contributed !== p.input.fundingGoal, 'FundingGoalExceeded');
    need(amount > 0n, 'ZeroAmountReceived');
    need(!!p.budget, 'EnrollmentRequired');
    this.canPull(from, p.escrow, amount); // The escrow counts what arrived, so the token's own refusal comes first.
    need(p.contributed + amount <= p.input.fundingGoal, 'FundingGoalExceeded');
    this.pull(from, p.escrow, amount);
    p.contributions.set(key(from), (p.contributions.get(key(from)) ?? 0n) + amount);
    p.contributed += amount;
  });}
  activate(_from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id);
    need(p.state === 0, 'InvalidProjectState');
    need(this.now <= p.input.fundingDeadline + V2_LIMITS.ACTIVATION_WINDOW, 'ActivationWindowClosed');
    need(p.contributed === p.input.fundingGoal, 'FundingGoalNotReached');
    need(!!p.budget, 'EnrollmentRequired');
    p.state = 1; p.milestones[0].state = 1;
  });}
  triggerFundingRefund(_from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id);
    need(p.state === 0, 'InvalidProjectState');
    need(this.now > p.input.fundingDeadline, 'DeadlineNotReached');
    need(p.contributed !== p.input.fundingGoal || this.now > p.input.fundingDeadline + V2_LIMITS.ACTIVATION_WINDOW, 'ActivationWindowOpen');
    this.openRefunds(p);
  });}
  submitEvidence(from: Address, id: Hash, milestoneId: bigint, evidenceHash: Hash, evidenceURI: string) {return this.tx(() => {
    const p = this.project(id);
    need(same(from, p.creator), 'Unauthorized');
    const m = this.currentMilestone(p, milestoneId);
    need(evidenceHash !== zeroHash && evidenceURI.length > 0 && new TextEncoder().encode(evidenceURI).length <= 256, 'InvalidEvidence');
    if (m.state === 1) need(this.now <= m.submissionDeadline, 'DeadlinePassed');
    else if (m.state === 4) need(m.rejectionCount === 1 && this.now <= m.retryDeadline, 'RetryUnavailable');
    else need(false, 'InvalidMilestoneState');
    Object.assign(m, {evidenceHash, evidenceURI, reviewDeadline: this.now + REVIEW, retryDeadline: 0n, state: 2});
  });}
  processTimeout(_from: Address, id: Hash, milestoneId: bigint) {return this.tx(() => this.expireMilestone(this.project(id), milestoneId));}
  finalize(_from: Address, id: Hash, milestoneId: bigint) {return this.tx(() => {
    const p = this.project(id), m = this.currentMilestone(p, milestoneId);
    need(m.state === 3, 'InvalidMilestoneState');
    m.state = 5; p.released += m.allocation; p.withdrawable += m.allocation;
    if (p.current + 1 === p.milestones.length) p.state = 3;
    else p.milestones[++p.current].state = 1;
  });}
  withdrawReleased(from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id);
    need(same(from, p.creator), 'Unauthorized');
    need(p.withdrawable > 0n, 'NothingToWithdraw');
    this.move(p.escrow, p.creator, p.withdrawable);
    p.withdrawn += p.withdrawable; p.withdrawable = 0n;
  });}
  claimRefund(from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id), principal = p.contributions.get(key(from)) ?? 0n;
    need(p.state === 2, 'InvalidProjectState');
    need(!p.claimed.has(key(from)), 'RefundAlreadyClaimed');
    need(principal > 0n, 'NothingToRefund');
    const amount = principal === p.principal ? p.pool : p.pool * principal / p.principal;
    p.claimed.add(key(from)); p.principal -= principal; p.pool -= amount; p.refunded += amount;
    this.move(p.escrow, from, amount);
    return amount;
  });}
  private currentMilestone(p: Project, milestoneId: bigint) {
    need(p.state === 1, 'InvalidProjectState');
    need(milestoneId < BigInt(p.milestones.length), 'InvalidMilestoneId');
    need(milestoneId === BigInt(p.current), 'InvalidMilestoneState');
    return p.milestones[p.current];
  }
  private expireMilestone(p: Project, milestoneId: bigint) {
    const m = this.currentMilestone(p, milestoneId);
    if (m.state === 1) {need(this.now > m.submissionDeadline, 'DeadlineNotReached'); m.state = 6; this.openRefunds(p);}
    else if (m.state === 2) {need(this.now > m.reviewDeadline, 'DeadlineNotReached'); this.reject(p, m);}
    else if (m.state === 4) {need(this.now > m.retryDeadline, 'DeadlineNotReached'); m.state = 6; this.openRefunds(p);}
    else need(false, 'InvalidMilestoneState');
  }
  private reject(p: Project, m: OnchainMilestone) {
    if (++m.rejectionCount === 1) {m.state = 4; m.retryDeadline = this.now + REVIEW;}
    else {m.state = 6; this.openRefunds(p);}
  }
  private openRefunds(p: Project) {p.state = 2; p.pool = p.contributed - p.released; p.principal = p.contributed;}

  // ReviewerStaking
  stake(from: Address, amount: bigint) {return this.tx(() => {
    need(amount > 0n, 'ZeroAmount'); this.pull(from, SIM.staking, amount); this.stakeOf(from).principal += amount;
  });}
  requestWithdraw(from: Address, amount: bigint) {return this.tx(() => {
    const s = this.stakeOf(from);
    need(s.pending === 0n, 'WithdrawalPending'); need(amount > 0n, 'ZeroAmount');
    need(amount <= s.principal - s.locked, 'InsufficientAvailableStake');
    s.pending = amount; s.readyAt = this.now + REVIEW;
  });}
  cancelWithdraw(from: Address) {return this.tx(() => {const s = this.stakeOf(from); need(s.pending > 0n, 'NoWithdrawalRequest'); s.pending = 0n; s.readyAt = 0n;});}
  withdrawStake(from: Address) {return this.tx(() => {
    const s = this.stakeOf(from);
    need(s.pending > 0n, 'NoWithdrawalRequest'); need(this.now >= s.readyAt, 'WithdrawalNotReady');
    this.move(SIM.staking, from, s.pending); s.principal -= s.pending; s.pending = 0n; s.readyAt = 0n;
  });}
  claimSlashCredit(from: Address) {return this.tx(() => {
    const amount = this.slashes.get(key(from)) ?? 0n; need(amount > 0n, 'NothingToClaim');
    this.move(SIM.staking, from, amount); this.slashes.set(key(from), 0n);
  });}

  // ReviewCoordinator
  registerProject(from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id);
    need(same(from, p.creator), 'Unauthorized'); need(!p.budget, 'AlreadyRegistered'); need(p.state === 0, 'EnrollmentTooLate');
    const budget = 2n * BigInt(p.milestones.length) * REWARD;
    this.pull(from, SIM.coordinator, budget);
    p.budget = {exists: true, closed: false, creator: p.creator, escrow: p.escrow, available: budget, reserved: 0n, refundable: 0n, openProposal: zeroHash, openReview: zeroHash};
  });}
  proposeReview(from: Address, id: Hash, milestoneId: bigint, reviewer: Address) {return this.tx(() => {
    const p = this.project(id), b = this.budget(p);
    need(same(from, p.creator), 'Unauthorized'); this.checkReviewer(p, reviewer);
    need(b.openProposal === zeroHash && b.openReview === zeroHash, 'OutstandingReview'); need(!b.closed, 'AlreadyClosed');
    need(milestoneId < BigInt(p.milestones.length), 'InvalidMilestoneId');
    const m = p.milestones[Number(milestoneId)];
    const snapshot: AttemptSnapshot = {projectId: id, milestoneId, attempt: m.rejectionCount + 1, evidenceHash: m.evidenceHash, criteriaHash: m.criteriaHash, deadline: m.reviewDeadline};
    need(this.matches(p, snapshot), 'StaleSnapshot'); this.checkWindow(snapshot.deadline);
    const reviewId = this.reviewId(id, milestoneId, snapshot.attempt);
    need(!this.reviews.has(reviewId), 'AlreadySettled'); need(b.available >= REWARD, 'InsufficientRewardBalance');
    const nonce = (this.nonces.get(reviewId) ?? 0n) + 1n; this.nonces.set(reviewId, nonce);
    const proposalId = keccak256(encodeAbiParameters([{type: 'uint256'}, {type: 'address'}, {type: 'bytes32'}, {type: 'uint256'}], [BigInt(this.chainId), SIM.coordinator, reviewId, nonce]));
    const latest = snapshot.deadline - WINDOW, acceptBy = this.now + DAY > latest ? latest : this.now + DAY;
    p.proposal = {exists: true, open: true, id: proposalId, reviewId, proposedReviewer: reviewer, nonce, acceptBy, snapshot};
    p.closeReason = undefined; b.openProposal = proposalId; b.available -= REWARD; b.reserved += REWARD;
  });}
  cancelProposal(from: Address, id: Hash) {return this.tx(() => {
    const p = this.openProposal(id); need(same(from, p.creator), 'Unauthorized'); this.release(p, 0);
  });}
  expireProposal(_from: Address, id: Hash) {return this.tx(() => {
    const p = this.openProposal(id), stale = !this.matches(p, p.proposal.snapshot);
    need(stale || this.now > p.proposal.acceptBy, 'DeadlineNotReached'); this.release(p, stale ? 2 : 1);
  });}
  acceptReview(from: Address, id: Hash) {return this.tx(() => {
    const p = this.openProposal(id), b = this.budget(p), {proposal} = p;
    need(same(from, proposal.proposedReviewer), 'NotProposedReviewer');
    need(this.now <= proposal.acceptBy, 'AssignmentExpired'); this.checkWindow(proposal.snapshot.deadline);
    need(this.matches(p, proposal.snapshot), 'StaleSnapshot');
    const s = this.stakeOf(from);
    need(s.active < 4n, 'CapacityExceeded'); need(s.principal >= BOND, 'IneligibleReviewer');
    need(s.principal - s.locked - s.pending >= BOND, 'InsufficientAvailableStake');
    proposal.open = false; b.openProposal = zeroHash; b.openReview = proposal.reviewId;
    this.reviews.set(proposal.reviewId, {state: 1, assignedReviewer: from, snapshot: proposal.snapshot, attempt: proposal.snapshot.attempt, milestoneId: proposal.snapshot.milestoneId, projectId: id});
    this.locks.set(proposal.reviewId, [from, p.creator, 1, false]); s.locked += BOND; ++s.active;
  });}
  recordDecision(from: Address, id: Hash, approved: boolean, rationaleHash: Hash) {return this.tx(() => {
    const p = this.project(id), b = this.budget(p), reviewId = b.openReview, r = this.reviews.get(reviewId);
    if (!r || r.state !== 1) throw new SimRevert('InvalidState');
    need(same(from, r.assignedReviewer), 'NotAssignedReviewer');
    need(this.now <= r.snapshot.deadline, 'ReviewExpired'); need(rationaleHash !== zeroHash, 'InvalidRationaleHash');
    need(this.matches(p, r.snapshot), 'StaleSnapshot');
    r.state = approved ? 2 : 3; this.clear(b);
    this.rewards.set(key(from), (this.rewards.get(key(from)) ?? 0n) + REWARD);
    const m = p.milestones[p.current];
    if (approved) m.state = 3; else this.reject(p, m);
    this.settleLock(reviewId, false);
  });}
  settleTimeout(_from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id), b = this.budget(p), reviewId = b.openReview, r = this.reviews.get(reviewId);
    if (!r || r.state !== 1) throw new SimRevert('InvalidState');
    need(this.now > r.snapshot.deadline, 'DeadlineNotReached');
    // Not matching any more means anyone already ran processMilestoneTimeout: only the lock is left to settle.
    if (this.matches(p, r.snapshot)) this.expireMilestone(p, r.snapshot.milestoneId);
    r.state = 4; this.clear(b); b.available += REWARD; this.settleLock(reviewId, true);
  });}
  claimRewards(from: Address) {return this.tx(() => {
    const amount = this.rewards.get(key(from)) ?? 0n; need(amount > 0n, 'NothingToClaim');
    this.move(SIM.coordinator, from, amount); this.rewards.set(key(from), 0n);
  });}
  closeProjectBudget(_from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id), b = this.budget(p);
    need(!b.closed, 'AlreadyClosed'); need(b.openProposal === zeroHash && b.openReview === zeroHash && b.reserved === 0n, 'OutstandingReview');
    need(p.state === 2 || p.state === 3, 'ProjectNotTerminal');
    b.closed = true; b.refundable = b.available; b.available = 0n;
  });}
  claimProjectRefund(from: Address, id: Hash) {return this.tx(() => {
    const p = this.project(id), b = this.budget(p);
    need(same(from, p.creator), 'Unauthorized'); need(b.refundable > 0n, 'NothingToClaim');
    this.move(SIM.coordinator, from, b.refundable); b.refundable = 0n;
  });}
  // CredentialNFT
  issue(_from: Address, id: Hash) {return this.tx(() => {const p = this.project(id); need(p.state === 3, 'ProjectNotCompleted'); need(!p.badge, 'ERC721InvalidSender'); p.badge = true;});}

  private budget(p: Project) {if (!p.budget) throw new SimRevert('InvalidProject'); return p.budget;}
  private openProposal(id: Hash) {const p = this.project(id); need(!!p.budget && p.proposal.open && p.budget.openProposal === p.proposal.id, 'StaleProposal'); return p;}
  private release(p: Project, reason: number) {const b = this.budget(p); p.proposal.open = false; p.closeReason = reason; b.openProposal = zeroHash; b.reserved -= REWARD; b.available += REWARD;}
  private clear(b: CoordinatorProject) {b.openReview = zeroHash; b.reserved -= REWARD;}
  private checkReviewer(p: Project, reviewer: Address) {need(![zeroAddress, p.creator, p.escrow, SIM.coordinator, SIM.staking].some(item => same(item, reviewer)), 'InvalidReviewer');}
  private checkWindow(deadline: bigint) {need(deadline >= this.now + WINDOW, 'InsufficientReviewTime');}
  private reviewId(id: Hash, milestoneId: bigint, attempt: number) {return keccak256(stringToHex(`${id}:${milestoneId}:${attempt}`));}
  private settleLock(reviewId: Hash, timedOut: boolean) {
    const lock = this.locks.get(reviewId)!, s = this.stakeOf(lock[0]);
    lock[2] = 2; lock[3] = timedOut; s.locked -= BOND; --s.active;
    if (timedOut) {s.principal -= SLASH; this.slashes.set(key(lock[1]), (this.slashes.get(key(lock[1])) ?? 0n) + SLASH);}
  }
  private matches(p: Project, s: AttemptSnapshot) {
    const m = p.milestones[Number(s.milestoneId)];
    return p.state === 1 && BigInt(p.current) === s.milestoneId && m.state === 2 && s.attempt >= 1 && s.attempt <= 2 && m.rejectionCount === s.attempt - 1
      && m.evidenceHash === s.evidenceHash && m.criteriaHash === s.criteriaHash && m.reviewDeadline === s.deadline;
  }

  // The same snapshots the real gateways return, so the screens cannot tell the two apart.
  private blockHash() {return keccak256(stringToHex(`block:${this.block}`));}
  accountSnapshot(account: Address): ReviewerSnapshot {
    const s = this.stakeOf(account), available = s.principal - s.locked - s.pending, slots = 4n - s.active, units = available / BOND;
    const capacity = s.principal < BOND ? 0n : slots < units ? slots : units;
    return {account, blockNumber: this.block, blockHash: this.blockHash(), timestamp: this.now, ...s, available, capacity, eligible: capacity > 0n,
      rewardAvailable: this.rewards.get(key(account)) ?? 0n, compensationAvailable: this.slashes.get(key(account)) ?? 0n,
      balance: this.balance(account), allowance: this.allowance(account, SIM.staking), minimum: BOND, bond: BOND, max: 4n, delay: REVIEW};
  }
  projectSnapshot(id: Hash, account?: Address): OnchainSnapshot {
    const p = this.project(id), {input} = p;
    return {blockNumber: this.block, blockTimestamp: this.now, creator: p.creator, reviewer: input.reviewer, enrollmentRegistry: SIM.registry, fundingToken: SIM.token,
      fundingGoal: input.fundingGoal, fundingDeadline: input.fundingDeadline, activationDeadline: input.fundingDeadline + V2_LIMITS.ACTIVATION_WINDOW,
      reviewPeriod: input.reviewPeriod, retryPeriod: input.retryPeriod, projectState: p.state, currentMilestoneId: BigInt(p.current), totalContributed: p.contributed,
      totalReleaseCredited: p.released, creatorWithdrawable: p.withdrawable, totalCreatorWithdrawn: p.withdrawn, remainingRefundPool: p.pool, totalRefunded: p.refunded,
      milestones: p.milestones.map(item => ({...item})), account, accountEthBalance: 10n ** 17n,
      accountTokenBalance: account ? this.balance(account) : 0n, accountAllowance: account ? this.allowance(account, p.escrow) : 0n,
      accountContribution: account ? p.contributions.get(key(account)) ?? 0n : 0n, accountRefundClaimed: !!account && p.claimed.has(key(account))};
  }
  reviewSnapshot(id: Hash, account?: Address): ProjectReviewSnapshot {
    const p = this.project(id), m = p.milestones[p.current];
    const project = p.budget ?? {exists: false, closed: false, creator: zeroAddress, escrow: zeroAddress, available: 0n, reserved: 0n, refundable: 0n, openProposal: zeroHash, openReview: zeroHash};
    const currentId = this.reviewId(id, BigInt(p.current), Math.min(m.rejectionCount + 1, 2));
    // As the real reader: the open review first, then the latest proposal's review (maybe a previous attempt), then the current one.
    const reviewId = project.openReview !== zeroHash ? project.openReview : p.proposal.exists ? p.proposal.reviewId : currentId, record = this.reviews.get(reviewId);
    return {projectId: id, creator: p.creator, escrow: p.escrow, blockNumber: this.block, blockHash: this.blockHash(), timestamp: this.now,
      reviewPeriod: p.input.reviewPeriod, retryPeriod: p.input.retryPeriod, coordinatorAllowance: account ? this.allowance(account, SIM.coordinator) : 0n,
      reviewerBudgetFunded: 2n * BigInt(p.milestones.length) * REWARD, inactivitySlash: SLASH, creatorSlashCredit: this.slashes.get(key(p.creator)) ?? 0n,
      metadataURI: p.input.metadataURI, metadataHash: p.input.metadataHash, currentReviewState: this.reviews.get(currentId)?.state ?? 0, supported: true,
      project: {...project}, proposal: {...p.proposal}, proposalCloseReason: p.closeReason,
      review: record ? {state: record.state, assignedReviewer: record.assignedReviewer, snapshot: record.snapshot} : {state: 0, assignedReviewer: zeroAddress, snapshot: noSnapshot},
      reviewId, lock: this.locks.get(reviewId) ?? [zeroAddress, zeroAddress, 0, false], currentMilestone: BigInt(p.current), projectState: p.state,
      milestone: {state: m.state, rejectionCount: m.rejectionCount, evidenceHash: m.evidenceHash, criteriaHash: m.criteriaHash, reviewDeadline: m.reviewDeadline, retryDeadline: m.retryDeadline, evidenceURI: m.evidenceURI},
      acceptanceTimeout: DAY, minimumReviewTime: WINDOW, reward: REWARD, account: account && this.accountSnapshot(account)};
  }
  badgeIssued(id: Hash) {return this.project(id).badge;}
}
