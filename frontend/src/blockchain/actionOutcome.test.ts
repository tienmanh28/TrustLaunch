import {describe, expect, it} from 'vitest';
import type {Address, Hash} from 'viem';
import {escrowActionOutcome, reviewerActionOutcome} from './actionOutcome';
import {contractLogs, type TestLog} from './contractLogs.test-support';
import {reviewConfig as config} from './reviewFixtures.test-support';
import type {ReviewerAction} from './reviewerModel';
import step8 from './wrappedContribute.fixture.json';

const account = `0x${'1'.repeat(40)}` as Address, stranger = `0x${'2'.repeat(40)}` as Address, id = `0x${'3'.repeat(64)}` as Hash, otherId = `0x${'4'.repeat(64)}` as Hash;
const {coordinatorAddress: coordinator, stakingAddress: staking, mockUSDCAddress: token} = config, snapshot = {} as never;
const receipt = (logs: TestLog[]) => ({logs}) as never;

/** action, contract that proves it, function, arguments, and the same call for another subject (project, proposal, reviewer…). */
const cases: [ReviewerAction, Address, string, unknown[], unknown[]?][] = [
  [{kind: 'approve', amount: 5n}, token, 'approve', [staking, 5n], [coordinator, 5n]],
  [{kind: 'stake', amount: 5n}, staking, 'stake', [5n], [6n]],
  [{kind: 'requestWithdraw', amount: 5n}, staking, 'requestWithdraw', [5n], [6n]],
  [{kind: 'cancelWithdraw'}, staking, 'cancelWithdraw', []],
  [{kind: 'withdraw'}, staking, 'withdraw', []],
  [{kind: 'claimSlashCredit', amount: 10n}, staking, 'claimSlashCredit', []],
  [{kind: 'approveReviewBudget', projectId: id, amount: 5n}, token, 'approve', [coordinator, 5n], [staking, 5n]],
  [{kind: 'registerProject', projectId: id, amount: 5n}, coordinator, 'registerProject', [id], [otherId]],
  [{kind: 'proposeReview', projectId: id, milestoneId: 0n, reviewer: stranger}, coordinator, 'proposeReview', [id, 0n, stranger], [id, 0n, account]],
  [{kind: 'cancelProposal', projectId: id, proposalId: id}, coordinator, 'cancelProposal', [id], [otherId]],
  [{kind: 'expireProposal', projectId: id, proposalId: id}, coordinator, 'expireProposal', [id], [otherId]],
  [{kind: 'acceptReview', projectId: id, proposalId: id}, coordinator, 'acceptReview', [id], [otherId]],
  [{kind: 'recordDecision', projectId: id, reviewId: id, snapshot, approved: true, rationaleHash: id}, coordinator, 'recordDecision', [id, true, id], [id, false, id]],
  [{kind: 'settleTimeout', projectId: id, reviewId: id, snapshot}, coordinator, 'settleTimeout', [id], [otherId]],
  [{kind: 'claimRewards', amount: 10n}, coordinator, 'claimRewards', []],
  [{kind: 'closeProjectBudget', projectId: id, amount: 1n}, coordinator, 'closeProjectBudget', [id], [otherId]],
  [{kind: 'claimProjectRefund', projectId: id, amount: 1n}, coordinator, 'claimProjectRefund', [id], [otherId]],
];
it.each(cases)('$kind is proven only by its own contract event', (action, address, functionName, args, otherArgs) => {
  const done = reviewerActionOutcome(config, account, action), logs = (change: object = {}) => contractLogs({account, address, functionName, args, ...change});
  expect(done(receipt(logs()))).toBe(true);
  expect(done(receipt([]))).toBe(false);
  expect(done(receipt(logs({address: stranger})))).toBe(false);
  expect(done(receipt(logs().map(log => ({...log, removed: true}))))).toBe(false);
  if (otherArgs) expect(done(receipt(logs({args: otherArgs})))).toBe(false);
});

describe('the real receipt of signing step 8, which MetaMask wrapped', () => {
  const contributor = '0x778e766f6A761914e1B5363108F4F2a3F732F008', escrowAddress = '0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6';
  const contributed = (amount: bigint, who: Address = contributor, logs = step8.logs) => escrowActionOutcome({mockUSDCAddress: '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609', escrowAddress}, who, {kind: 'contribute', amount})(receipt(logs as TestLog[]));
  it('went to DelegationManager, not to the Escrow', () => expect(step8.to.toLowerCase()).toBe('0xdb9b1e94b5b69df7e401ddbede43491141047db3'));
  it('proves the contribution of 10 mUSDC by the deployer wallet and nothing else', () => {
    expect(contributed(10_000_000n)).toBe(true); expect(contributed(9_000_000n)).toBe(false); expect(contributed(10_000_000n, account)).toBe(false);
  });
  it('proves nothing once the Escrow event is missing, although token and DelegationManager events remain', () => {
    const rest = step8.logs.filter(log => log.address.toLowerCase() !== escrowAddress.toLowerCase());
    expect(rest).toHaveLength(3); expect(contributed(10_000_000n, contributor, rest)).toBe(false);
  });
});
