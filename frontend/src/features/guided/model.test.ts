import {activeReviewFixture} from '../../blockchain/reviewFixtures.test-support';
import {describe, expect, it} from 'vitest';
import {getProjectNextAction, projectJourney} from './model';
import {actionPreview} from './TransactionPreview';
import type {OnchainSnapshot} from '../../blockchain/types';
const creator = '0x1111111111111111111111111111111111111111';
const reviewer = '0x2222222222222222222222222222222222222222';
const contributor = '0x3333333333333333333333333333333333333333';
const state = (overrides: Partial<OnchainSnapshot> = {}): OnchainSnapshot => ({blockNumber: 100n, blockTimestamp: 10n, creator, reviewer, fundingToken:creator, fundingGoal:100n, fundingDeadline:100n, reviewPeriod:20n, retryPeriod:20n, projectState:1,currentMilestoneId:0n,totalContributed:100n,totalReleaseCredited:0n,creatorWithdrawable:0n,totalCreatorWithdrawn:0n,remainingRefundPool:0n,totalRefunded:0n,account:creator,accountEthBalance:0n,accountTokenBalance:0n,accountAllowance:0n,accountContribution:0n,accountRefundClaimed:false,milestones:[{allocation:1_000_000n,submissionDeadline:100n,reviewDeadline:100n,retryDeadline:100n,rejectionCount:0,criteriaHash:'0x00',evidenceHash:'0x00',evidenceURI:'',state:1}],...overrides});
describe('guided presentation of existing legal actions', () => {
  it('Creator funding waits; contributor can fund', () => {const s=state({projectState:0,totalContributed:0n});expect(getProjectNextAction(s,creator).type).toBe('wait');expect(getProjectNextAction(s,contributor).type).toBe('fund');});
  it('a full project is started by its Creator; other wallets are told to wait', () => {
    const s = state({projectState: 0, totalContributed: 100n, fundingGoal: 100n});
    expect(getProjectNextAction(s, creator).type).toBe('activate');
    expect(getProjectNextAction(s, contributor)).toMatchObject({type: 'wait', description: expect.stringContaining('ví Creator')});
  });
  it('Creator submits evidence',()=>expect(getProjectNextAction(state(),creator).type).toBe('evidence'));
  it('Reviewer reviews submitted evidence',()=>{const s=state();s.milestones[0].state=2;expect(getProjectNextAction(s,reviewer).type).toBe('review');expect(getProjectNextAction(s,creator).type).toBe('wait');});
  it('approval permits permissionless finalization',()=>{const s=state();s.milestones[0].state=3;expect(getProjectNextAction(s,creator).type).toBe('finalize');});
  it('D2 completed / released creates a payout step for Creator',()=>{const s=state({projectState:3,creatorWithdrawable:1_000_000n});s.milestones[0].state=5;expect(getProjectNextAction(s,creator).title).toBe('Rút 1 mUSDC');expect(projectJourney(s).map(x=>x.status)).toEqual(['completed','completed','completed','completed','current']);});
  it('completed without credit has no milestone action',()=>expect(getProjectNextAction(state({projectState:3}),creator).type).toBe('wait'));
  it('Contributor refund eligibility uses existing availability',()=>{expect(getProjectNextAction(state({projectState:2,account:contributor,accountContribution:10n}),contributor).type).toBe('claimRefund');});
  it('disconnected and wrong network guidance',()=>{expect(getProjectNextAction(state()).type).toBe('connect');expect(getProjectNextAction(state(),creator,false).type).toBe('network');});
  it('assigned Phase 3 reviewer has a decision workflow and separate reward guidance',()=>{const r=activeReviewFixture();const wallet=r.account!.account;expect(getProjectNextAction(state(),wallet,true,r).type).toBe('assignedReview');r.review.state=2;r.account!.rewardAvailable=10_000_000n;expect(getProjectNextAction(state({projectState:3}),wallet,true,r).type).toBe('reward');});
  it('preview preserves the action and distinguishes finalization from transfer',()=>{const action={kind:'finalize' as const,milestoneId:0n};const before=structuredClone(action);expect(actionPreview(action,state()).movement).toBe('Không chuyển token ngay');expect(action).toEqual(before);});
});
