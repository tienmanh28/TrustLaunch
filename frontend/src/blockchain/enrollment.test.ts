import {expect, it} from 'vitest';
import {zeroHash} from 'viem';
import {enrollmentReasons, cleanupReasons, acceptanceReasons, proposalReasons} from './reviewModel';
import {phase3ActivationReasons} from './activationGuard';
import {reviewFixture, creator, reviewConfig} from './reviewFixtures.test-support';
import type {OnchainSnapshot} from './types';
function ready() {const s = reviewFixture(); Object.assign(s, {reviewPeriod: 172800n, retryPeriod: 172800n, coordinatorAllowance: 20_000_000n, reviewerBudgetFunded: 20_000_000n, projectState: 0}); s.project.exists = false; s.milestone.state = 0; return s;}
it('enrollment creator, terms, balance, allowance, duplicate and late gates', () => {
 const s = ready(); expect(enrollmentReasons(s, creator)).toEqual([]);
 expect(enrollmentReasons(s, s.account!.account)).not.toEqual([]);
 s.coordinatorAllowance = 0n; expect(enrollmentReasons(s, creator).join()).toContain('approve'); expect(enrollmentReasons(s, creator, true)).toEqual([]);
 s.account!.balance = 0n; expect(enrollmentReasons(s, creator, true).join()).toContain('Số dư');
 s.account!.balance = 100_000_000n; s.retryPeriod = 259200n; expect(enrollmentReasons(s, creator).join()).toContain('48 giờ');
 s.retryPeriod = 172800n; s.project.exists = true; expect(enrollmentReasons(s, creator).join()).toContain('đã đăng ký');
 s.project.exists = false; s.projectState = 1; expect(enrollmentReasons(s, creator).join()).toContain('Funding');
});
it('activation Phase 3 enrollment/budget/config gates preserve legacy reviewer', () => {
 const r = ready(); const s = {creator, reviewer: reviewConfig.coordinatorAddress, reviewPeriod: 172800n, retryPeriod: 172800n, milestones: [{}]} as OnchainSnapshot;
 const p = {...r.project, available: 20_000_000n, reserved: 0n, openProposal: zeroHash};
 expect(phase3ActivationReasons(s, p, reviewConfig.coordinatorAddress).join()).toContain('chưa đăng ký với hệ thống thẩm định');
 p.exists = true; expect(phase3ActivationReasons(s, p, reviewConfig.coordinatorAddress)).toEqual([]);
 p.available = 0n; expect(phase3ActivationReasons(s, p, reviewConfig.coordinatorAddress).join()).toContain('Ngân sách');
 s.reviewer = creator; expect(phase3ActivationReasons(s, p, reviewConfig.coordinatorAddress)).toEqual([]);
});
it('cleanup does not release locally; only authoritative pointer removal allows replacement', () => {
 const s = reviewFixture(); expect(cleanupReasons(s, creator, 'cancelProposal')).toEqual([]);
 expect(proposalReasons(s, creator).join()).toContain('Còn lời mời');
 s.proposal.open = false; s.project.openProposal = zeroHash; s.project.reserved = 0n; s.project.available += s.reward;
 expect(proposalReasons(s, creator)).toEqual([]); expect(acceptanceReasons(s, s.account!.account).join()).toContain('đóng');
});
