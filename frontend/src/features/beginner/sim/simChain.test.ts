import {keccak256, stringToHex, type Address, type Hash} from 'viem';
import {beforeEach, describe, expect, it} from 'vitest';
import {getAccountNextAction, getProjectNextAction, type BeginnerFacts} from '../../guided/model';
import {DAY, HOUR, SIM, SimChain} from './simChain';

const M = 1_000_000n, NOW = 1_800_000_000n;
const creator: Address = `0x${'a1'.repeat(20)}`, backer: Address = `0x${'b2'.repeat(20)}`, reviewer: Address = `0x${'c3'.repeat(20)}`, stranger: Address = `0x${'d4'.repeat(20)}`;
const hash = (text: string) => keccak256(stringToHex(text));
let chain: SimChain, id: Hash;

const create = (milestones = 1) => chain.createProject(creator, {slug: 'vuon-rau', reviewer: SIM.coordinator, fundingGoal: 1_000n * M, fundingDeadline: chain.now + 14n * DAY,
  reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, metadataHash: hash('meta'), metadataURI: 'ipfs://meta',
  milestones: Array.from({length: milestones}, (_, index) => ({allocation: 1_000n * M / BigInt(milestones), submissionDeadline: chain.now + BigInt(44 + index * 30) * DAY, criteriaHash: hash(`c${index}`)}))});
const enroll = (milestones = 1) => {const budget = BigInt(milestones) * 20n * M; chain.approve(creator, SIM.coordinator, budget); chain.registerProject(creator, id);};
const fund = () => {chain.approve(backer, chain.escrowOf(id), 1_000n * M); chain.contribute(backer, id, 1_000n * M);};
const stake = () => {chain.approve(reviewer, SIM.staking, 100n * M); chain.stake(reviewer, 100n * M);};
const task = (intent: BeginnerFacts['intent'], wallet: Address, leaving = false) => {
  const s = chain.projectSnapshot(id, wallet);
  return getProjectNextAction(s, wallet, true, chain.reviewSnapshot(id, wallet), {intent, leaving, account: chain.accountSnapshot(wallet),
    badge: chain.badgeIssued(id) ? 'issued' : 'eligible'}).type;
};
const held = () => [creator, backer, reviewer, stranger, SIM.coordinator, SIM.staking, chain.escrowOf(id)].reduce((sum, item) => sum + chain.balance(item), 0n);

beforeEach(() => {
  chain = new SimChain(NOW);
  for (const who of [creator, backer, reviewer]) chain.faucet(who);
  id = create();
});

describe('one life cycle, one task at a time for each role', () => {
  it('leads the creator, the contributor and the reviewer to a completed project', () => {
    const all = held();
    expect(task('creator', creator)).toBe('enroll');
    expect(task('contributor', backer)).toBe('waitOpening');
    enroll();
    expect(task('creator', creator)).toBe('waitFunding');
    expect(task('contributor', backer)).toBe('fund');
    expect(task('contributor', stranger)).toBe('token');
    expect(task('contributor', creator)).toBe('ownProject');
    fund();
    expect(task('creator', creator)).toBe('activate');
    expect(task('contributor', backer)).toBe('track');
    chain.activate(creator, id);
    expect(task('creator', creator)).toBe('evidence');
    chain.submitEvidence(creator, id, 0n, hash('e'), 'ipfs://e');
    expect(task('creator', creator)).toBe('invite');
    expect(task('reviewer', reviewer)).toBe('stake');
    stake();
    expect(task('reviewer', reviewer)).toBe('waitInvitation');
    chain.proposeReview(creator, id, 0n, reviewer);
    expect(task('creator', creator)).toBe('waitAcceptance');
    expect(task('reviewer', reviewer)).toBe('accept');
    chain.acceptReview(reviewer, id);
    expect(task('creator', creator)).toBe('waitDecision');
    expect(task('reviewer', reviewer)).toBe('decide');
    chain.recordDecision(reviewer, id, true, hash('why'));
    expect(task('creator', creator)).toBe('finalize');
    expect(task('reviewer', reviewer)).toBe('reward');
    chain.finalize(creator, id, 0n);
    expect(task('creator', creator)).toBe('withdraw');
    chain.withdrawReleased(creator, id);
    expect(task('creator', creator)).toBe('badge');
    expect(task('contributor', backer)).toBe('completed');
    chain.issue(creator, id);
    expect(task('creator', creator)).toBe('closeBudget');
    chain.closeProjectBudget(creator, id);
    expect(task('creator', creator)).toBe('claimBudgetRefund');
    chain.claimProjectRefund(creator, id);
    expect(task('creator', creator)).toBe('done');
    chain.claimRewards(reviewer);
    expect(task('reviewer', reviewer)).toBe('waitInvitation');
    expect(task('reviewer', reviewer, true)).toBe('requestWithdraw');
    chain.requestWithdraw(reviewer, 100n * M);
    expect(task('reviewer', reviewer, true)).toBe('waitStake');
    chain.warp(2n * DAY);
    expect(task('reviewer', reviewer, true)).toBe('withdrawStake');
    chain.withdrawStake(reviewer);
    expect(held()).toBe(all);
    expect([creator, backer, reviewer].map(item => chain.balance(item) / M)).toEqual([1_990n, 0n, 1_010n]);
    expect([SIM.coordinator, SIM.staking, chain.escrowOf(id)].map(item => chain.balance(item))).toEqual([0n, 0n, 0n]);
  });

  it('gives the creator one more try after a rejection, then opens refunds after the second', () => {
    enroll(); fund(); stake(); chain.activate(creator, id);
    for (const attempt of [1, 2]) {
      expect(task('creator', creator)).toBe('evidence');
      chain.submitEvidence(creator, id, 0n, hash(`e${attempt}`), 'ipfs://e');
      expect(task('creator', creator)).toBe('invite');
      chain.proposeReview(creator, id, 0n, reviewer); chain.acceptReview(reviewer, id);
      chain.recordDecision(reviewer, id, false, hash('no'));
    }
    expect(task('contributor', backer)).toBe('claimRefund');
    chain.claimRefund(backer, id);
    expect(task('contributor', backer)).toBe('refunded');
    expect(chain.balance(backer)).toBe(1_000n * M);
    // Both attempts were paid, so nothing is left of the budget.
    expect(task('creator', creator)).toBe('failed');
    expect(chain.accountSnapshot(reviewer).rewardAvailable).toBe(20n * M);
  });

  it('repeats the middle of the flow for every milestone', () => {
    id = chain.createProject(creator, {...chain.inputOf(id), slug: 'hai-cot-moc', milestones: [0, 1].map(index =>
      ({allocation: 500n * M, submissionDeadline: chain.now + BigInt(44 + index * 30) * DAY, criteriaHash: hash(`c${index}`)}))});
    enroll(2); fund(); stake(); chain.activate(creator, id);
    for (const milestone of [0n, 1n]) {
      expect(task('creator', creator)).toBe('evidence');
      chain.submitEvidence(creator, id, milestone, hash('e'), 'ipfs://e');
      chain.proposeReview(creator, id, milestone, reviewer); chain.acceptReview(reviewer, id);
      chain.recordDecision(reviewer, id, true, hash('ok'));
      expect(task('creator', creator)).toBe('finalize');
      chain.finalize(creator, id, milestone);
      expect(task('creator', creator)).toBe('withdraw');
      chain.withdrawReleased(creator, id);
    }
    expect(task('creator', creator)).toBe('badge');
  });
});

describe('late or missing people', () => {
  it('opens refunds when funding closes short', () => {
    enroll(); chain.approve(backer, chain.escrowOf(id), 400n * M); chain.contribute(backer, id, 400n * M);
    chain.warp(14n * DAY + 1n);
    expect(task('creator', creator)).toBe('triggerFundingRefund');
    expect(task('contributor', backer)).toBe('triggerFundingRefund');
    expect(task('contributor', stranger)).toBe('closed');
    chain.triggerFundingRefund(backer, id);
    expect(task('contributor', backer)).toBe('claimRefund');
    expect(task('creator', creator)).toBe('closeBudget');
  });

  it('opens refunds when nobody starts a funded project within seven days', () => {
    enroll(); fund(); chain.warp(21n * DAY + 1n);
    expect(task('creator', creator)).toBe('triggerFundingRefund');
    expect(() => chain.activate(creator, id)).toThrow('ActivationWindowClosed');
  });

  it('takes 10 mUSDC from a reviewer who misses the deadline and gives it to the creator', () => {
    enroll(); fund(); stake(); chain.activate(creator, id); chain.submitEvidence(creator, id, 0n, hash('e'), 'ipfs://e');
    chain.proposeReview(creator, id, 0n, reviewer); chain.acceptReview(reviewer, id); chain.warp(2n * DAY + 1n);
    expect(task('reviewer', reviewer)).toBe('missedDeadline');
    expect(task('creator', creator)).toBe('settleTimeout');
    chain.settleTimeout(creator, id);
    expect(task('creator', creator)).toBe('evidence');
    const late = chain.accountSnapshot(reviewer);
    expect([late.principal, late.locked, late.capacity]).toEqual([90n * M, 0n, 0n]);
    expect(getAccountNextAction({intent: 'reviewer', account: late})).toBe('stake');
    chain.warp(2n * DAY + 1n);
    expect(task('creator', creator)).toBe('processTimeout');
    chain.processTimeout(creator, id, 0n); chain.closeProjectBudget(creator, id); chain.claimProjectRefund(creator, id);
    expect(task('creator', creator)).toBe('claimCompensation');
    chain.claimSlashCredit(creator);
    expect(task('creator', creator)).toBe('failed');
  });

  it('asks the creator to clear an unanswered invitation, or to wait when no reviewer can start any more', () => {
    enroll(); fund(); chain.activate(creator, id); chain.submitEvidence(creator, id, 0n, hash('e'), 'ipfs://e');
    chain.proposeReview(creator, id, 0n, reviewer); chain.warp(24n * HOUR);
    expect(task('creator', creator)).toBe('waitAcceptance');
    chain.warp(1n);
    expect(task('creator', creator)).toBe('waitReviewDeadline');
    chain.expireProposal(creator, id); chain.warp(DAY);
    expect(task('creator', creator)).toBe('processTimeout');
  });

  it('refuses a second faucet on the same day', () => {
    expect(() => chain.faucet(creator)).toThrow('FaucetCooldownActive');
    chain.warp(DAY);
    expect(chain.faucet(creator)).toBe(1_000n * M);
  });
});
