// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "base-test/TestBase.sol";
import {MockUSDC} from "base/mocks/MockUSDC.sol";
import {IERC20} from "base/interfaces/IERC20.sol";
import {ReviewerStaking} from "base/ReviewerStaking.sol";
import {ChallengeCoordinator as C} from "../src/ChallengeCoordinator.sol";
import {ChallengeEscrow as E} from "../src/ChallengeEscrow.sol";
import {ChallengeFactory} from "../src/ChallengeFactory.sol";

interface EvidenceVm {
    struct Log { bytes32[] topics; bytes data; address emitter; }
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function writeFile(string calldata path, string calldata data) external;
    function toString(bytes calldata value) external pure returns (string memory);
    function toString(address value) external pure returns (string memory);
    function toString(uint256 value) external pure returns (string memory);
}

contract ChallengeCoordinatorTest is TestBase {
    MockUSDC internal token;
    C internal c;
    ReviewerStaking internal staking;
    E internal e;
    bytes32 internal projectId;
    address internal creator = address(0xc1);
    address internal reviewer = address(0xa1);
    address internal challenger = address(0xb1);
    address[3] internal primary = [address(0xd1),address(0xd2),address(0xd3)];
    address[3] internal backup = [address(0xe1),address(0xe2),address(0xe3)];
    EvidenceVm internal evm = EvidenceVm(address(vm));

    function setUp() public virtual {
        vm.warp(1000);
        token = new MockUSDC(1_000_000e6);
        c = _coordinator(C.FallbackRule.Uphold);
        staking = c.staking();
        token.transfer(creator,10_000e6); token.transfer(reviewer,10_000e6); token.transfer(challenger,10_000e6);
        (projectId,e) = _create("one");
        _activate(e);
        vm.startPrank(reviewer);
        token.approve(address(staking),type(uint256).max); staking.stake(400e6);
        vm.stopPrank();
        vm.prank(challenger); token.approve(address(c),type(uint256).max);
    }
    function _coordinator(C.FallbackRule fallback_) internal returns (C) {
        return new C(token,10e6,2 days,2 days,2 days,fallback_,primary,backup);
    }
    function _create(string memory tag) internal returns (bytes32 id,E escrow) {
        E.Input[] memory inputs = new E.Input[](2);
        inputs[0] = E.Input(40e6,uint64(block.timestamp+30 days),keccak256("criteria0"));
        inputs[1] = E.Input(60e6,uint64(block.timestamp+60 days),keccak256("criteria1"));
        vm.startPrank(creator);
        (id,escrow) = c.factory().create(keccak256(bytes(tag)),"ipfs://metadata",uint64(block.timestamp+1 days),2 days,2 days,inputs);
        token.approve(address(c),type(uint256).max); c.fundBudget(id);
        vm.stopPrank();
    }
    function _activate(E escrow) internal {
        token.approve(address(escrow),100e6); escrow.contribute(100e6); escrow.activate();
        vm.prank(creator); escrow.submitEvidence(0,keccak256("evidence0"),"ipfs://evidence0");
    }
    function _accepted() internal returns (bytes32 id) {
        vm.prank(creator); id = c.propose(projectId,reviewer);
        vm.prank(reviewer); c.accept(id);
    }
    function _provisional(bool approved) internal returns (bytes32 id) {
        id = _accepted(); vm.prank(reviewer); c.decide(id,approved,keccak256("rationale"));
    }
    function _challenged(bool approved) internal returns (bytes32 id) {
        id = _provisional(approved); vm.prank(challenger); c.challenge(id,keccak256("counter"),"ipfs://counter");
    }
    function _vote(bytes32 id,address member,bool approved) internal {
        vm.prank(member); c.vote(id,approved);
        if (c.review(id).status == C.Status.Resolved) {
            uint256 deadline=c.review(id).challengeDeadline;
            if(block.timestamp<=deadline)vm.warp(deadline+1);
            c.finalize(id);
        }
    }
    function _finish(bytes32 id) internal { vm.warp(c.review(id).challengeDeadline+1); c.finalize(id); }
    function _solvent() internal view {
        assertEq(token.balanceOf(address(c)),c.totalBudget()+c.totalBonds()+c.totalCredits());
        assertEq(token.balanceOf(address(staking)),staking.totalPrincipal()+staking.totalSlashCredit());
        assertEq(token.balanceOf(address(e)),e.totalContributed()-e.totalWithdrawn()-e.totalRefunded());
        assertTrue(staking.lockedStake(reviewer) <= staking.principal(reviewer));
    }
    function testApprovalHeldUntilStrictDeadlineAndCollateralStaysLocked() public {
        bytes32 id = _provisional(true);
        assertEq(e.creatorCredit(),0); assertEq(staking.lockedStake(reviewer),100e6);
        vm.expectRevert(E.WrongState.selector); e.timeoutUnsubmitted();
        vm.prank(creator); vm.expectRevert(E.Invalid.selector); e.withdrawCreator();
        vm.warp(c.review(id).challengeDeadline);
        vm.expectRevert(C.Deadline.selector); c.finalize(id);
        vm.warp(block.timestamp+1); c.finalize(id);
        assertEq(e.creatorCredit(),40e6); assertEq(e.totalEarned(),40e6);
        assertEq(e.currentMilestone(),1); assertEq(uint256(e.milestone(1).state),uint256(E.MilestoneState.InProgress));
        assertEq(staking.lockedStake(reviewer),0); assertEq(c.credits(reviewer),10e6); _solvent();
    }
    function testPrimaryOverturnReturnsBondWithoutSubjectiveSlash() public {
        bytes32 id = _challenged(true);
        _vote(id,primary[0],false); assertEq(e.creatorCredit(),0);
        _vote(id,primary[1],false);
        assertEq(uint256(c.review(id).status),uint256(C.Status.Finalized));
        assertEq(e.creatorCredit(),0); assertEq(e.milestone(0).rejections,1);
        assertEq(c.credits(challenger),10e6); assertEq(c.credits(reviewer),10e6);
        assertEq(staking.principal(reviewer),400e6); assertEq(staking.totalSlashCredit(),0); _solvent();
        vm.expectRevert(C.WrongState.selector); c.finalize(id);
        vm.prank(primary[2]); vm.expectRevert(C.WrongState.selector); c.vote(id,true);
    }
    function testPrimaryUpholdCreditsLosingBondOnceAndPullsExactly() public {
        bytes32 id = _challenged(true); _vote(id,primary[0],true); _vote(id,primary[2],true);
        assertEq(c.credits(reviewer),20e6); assertEq(c.totalBonds(),0);
        uint256 beforeBalance = token.balanceOf(reviewer);
        vm.prank(reviewer); c.claimCredit();
        assertEq(token.balanceOf(reviewer),beforeBalance+20e6); assertEq(c.credits(reviewer),0); _solvent();
        vm.prank(reviewer); vm.expectRevert(C.Invalid.selector); c.claimCredit();
    }
    function testExactPrimaryBoundaryAndDisjointBackupVoting() public {
        bytes32 id = _challenged(false); C.Review memory r = c.review(id);
        vm.warp(r.primaryDeadline);
        vm.prank(backup[0]); vm.expectRevert(C.Unauthorized.selector); c.vote(id,true);
        _vote(id,primary[0],false);
        vm.warp(r.primaryDeadline+1);
        vm.prank(primary[1]); vm.expectRevert(C.Unauthorized.selector); c.vote(id,false);
        _vote(id,backup[0],true); _vote(id,backup[1],true);
        assertEq(e.creatorCredit(),40e6); assertEq(c.credits(challenger),10e6); _solvent();
    }
    function testFixedFallbackUpholdAfterBothQuorumsFail() public {
        bytes32 id = _challenged(true); C.Review memory r = c.review(id);
        _vote(id,primary[0],false);
        vm.warp(r.primaryDeadline+1); _vote(id,backup[0],false);
        vm.warp(r.backupDeadline);
        vm.expectRevert(C.Deadline.selector); c.finalize(id);
        vm.warp(r.backupDeadline+1);
        vm.prank(backup[1]); vm.expectRevert(C.Deadline.selector); c.vote(id,false);
        c.finalize(id);
        assertEq(e.creatorCredit(),40e6); assertEq(c.credits(reviewer),20e6); _solvent();
    }
    function testFallbackRejectIsExplicitDeploymentInput() public {
        c = _coordinator(C.FallbackRule.Reject); staking = c.staking();
        (projectId,e) = _create("reject-fallback"); _activate(e);
        vm.startPrank(reviewer); token.approve(address(staking),type(uint256).max); staking.stake(100e6); vm.stopPrank();
        vm.prank(challenger); token.approve(address(c),type(uint256).max);
        bytes32 id = _challenged(true); vm.warp(c.review(id).backupDeadline+1); c.finalize(id);
        assertEq(e.creatorCredit(),0); assertEq(c.credits(challenger),10e6);
        assertEq(staking.totalSlashCredit(),0); _solvent();
    }
    function testChallengeAtExactDeadlineAndNoSecondBond() public {
        bytes32 id = _provisional(true); vm.warp(c.review(id).challengeDeadline);
        vm.prank(challenger); c.challenge(id,keccak256("counter"),"ipfs://counter");
        uint256 balance = token.balanceOf(challenger);
        vm.prank(challenger); vm.expectRevert(C.WrongState.selector); c.challenge(id,keccak256("other"),"ipfs://other");
        assertEq(token.balanceOf(challenger),balance); assertEq(c.totalBonds(),10e6); _solvent();
    }
    function testLateChallengeRejectedWithoutTakingFunds() public {
        bytes32 id = _provisional(true); vm.warp(c.review(id).challengeDeadline+1);
        vm.prank(challenger); vm.expectRevert(C.Deadline.selector); c.challenge(id,keccak256("counter"),"ipfs://counter");
        assertEq(c.totalBonds(),0); c.finalize(id); _solvent();
    }
    function testDuplicateAndConflictingVotesDoNotFormQuorum() public {
        bytes32 id = _challenged(true); _vote(id,primary[0],false);
        vm.prank(primary[0]); vm.expectRevert(C.DuplicateVote.selector); c.vote(id,true);
        _vote(id,primary[1],true);
        assertEq(uint256(c.review(id).status),uint256(C.Status.Challenged));
        _vote(id,primary[2],false); assertEq(e.creatorCredit(),0); _solvent();
    }
    function testOnlyNamedReviewerCanAcceptAndDecideAndBindingCannotBeForged() public {
        vm.prank(creator); bytes32 id = c.propose(projectId,reviewer);
        vm.prank(challenger); vm.expectRevert(C.Unauthorized.selector); c.accept(id);
        vm.prank(reviewer); c.accept(id);
        vm.prank(creator); vm.expectRevert(C.Unauthorized.selector); c.decide(id,true,keccak256("reason"));
        vm.expectRevert(C.Unauthorized.selector); c.enroll(keccak256("fake"),e,creator);
        vm.expectRevert(E.Unauthorized.selector); e.settle(0,true);
        vm.expectRevert(E.Unauthorized.selector); e.hold(0); _solvent();
    }
    function testObjectiveTimeoutOnlyAfterDeadlineSlashesTenOnce() public {
        bytes32 id = _accepted(); vm.warp(c.review(id).reviewDeadline);
        vm.expectRevert(C.Deadline.selector); c.timeoutReview(id);
        vm.warp(block.timestamp+1);
        vm.prank(reviewer); vm.expectRevert(C.Deadline.selector); c.decide(id,true,keccak256("late"));
        c.timeoutReview(id);
        assertEq(staking.principal(reviewer),390e6); assertEq(staking.slashCredit(creator),10e6);
        assertEq(staking.lockedStake(reviewer),0); assertEq(c.credits(reviewer),0);
        assertEq(c.project(projectId).budget,40e6); assertEq(e.milestone(0).rejections,1);
        vm.expectRevert(C.WrongState.selector); c.timeoutReview(id); _solvent();
    }
    function testTwoRejectedAttemptsRefundOnlyUnearnedAndRetainEarlierAllocation() public {
        bytes32 id = _provisional(true); _finish(id);
        vm.prank(creator); e.withdrawCreator();
        vm.prank(creator); e.submitEvidence(1,keccak256("m1a1"),"ipfs://m1a1");
        id = _provisional(false); _finish(id);
        assertEq(e.milestone(1).rejections,1); assertEq(uint256(e.state()),uint256(E.State.Active));
        vm.prank(creator); e.submitEvidence(1,keccak256("m1a2"),"ipfs://m1a2");
        id = _provisional(false); _finish(id);
        assertEq(e.milestone(1).rejections,2); assertEq(uint256(e.state()),uint256(E.State.Refundable));
        assertEq(e.refundPool(),60e6); assertEq(e.totalEarned(),40e6);
        uint256 balance = token.balanceOf(address(this)); e.claimRefund();
        assertEq(token.balanceOf(address(this)),balance+60e6);
        c.closeBudget(projectId); assertEq(c.credits(creator),10e6);
        vm.expectRevert(E.WrongState.selector); e.claimRefund(); _solvent();
    }
    function testChallengeDoesNotConsumeAnAttempt() public {
        bytes32 id = _challenged(false);
        assertEq(e.milestone(0).rejections,0); _vote(id,primary[0],true); _vote(id,primary[1],true);
        assertEq(e.milestone(0).rejections,0); assertEq(e.currentMilestone(),1); _solvent();
    }
    function testOneDisputedProjectDoesNotBlockAnother() public {
        bytes32 first = _challenged(true);
        (bytes32 p2,E e2) = _create("two"); _activate(e2);
        vm.prank(creator); bytes32 second = c.propose(p2,reviewer);
        vm.prank(reviewer); c.accept(second); vm.prank(reviewer); c.decide(second,true,keccak256("reason"));
        vm.warp(c.review(second).challengeDeadline+1); c.finalize(second);
        assertEq(e2.creatorCredit(),40e6); assertEq(e.creatorCredit(),0);
        assertEq(uint256(c.review(first).status),uint256(C.Status.Challenged));
        assertEq(staking.lockedStake(reviewer),100e6); _solvent();
    }
    function testWithdrawReservationsCannotConsumeLockedPrincipal() public {
        bytes32 id = _provisional(true);
        vm.startPrank(reviewer);
        staking.requestWithdraw(300e6);
        vm.expectRevert(ReviewerStaking.WithdrawalPending.selector);
        staking.requestWithdraw(1);
        vm.stopPrank();
        // Request remains reserved through the challenge; settlement releases only its own lock.
        _finish(id); assertEq(staking.pendingWithdrawal(reviewer),300e6); assertEq(staking.availableStake(reviewer),100e6); _solvent();
    }
    function testResolverCannotBeReviewerOrChallenger() public {
        vm.prank(creator); vm.expectRevert(C.Invalid.selector); c.propose(projectId,primary[0]);
        bytes32 id = _provisional(true);
        vm.prank(backup[0]); vm.expectRevert(C.Invalid.selector); c.challenge(id,keccak256("counter"),"ipfs://counter");
        vm.prank(reviewer); vm.expectRevert(C.Invalid.selector); c.challenge(id,keccak256("counter"),"ipfs://counter");
        assertEq(c.totalBonds(),0); _solvent();
    }
    function testMalformedEvidenceAndZeroRationaleFailBeforeCustody() public {
        bytes32 id = _accepted();
        vm.prank(reviewer); vm.expectRevert(C.Invalid.selector); c.decide(id,true,0);
        vm.prank(reviewer); c.decide(id,true,keccak256("r"));
        vm.prank(challenger); vm.expectRevert(C.Invalid.selector); c.challenge(id,0,"ipfs://x");
        vm.prank(challenger); vm.expectRevert(C.Invalid.selector); c.challenge(id,keccak256("x"),"");
        assertEq(c.totalBonds(),0); _solvent();
    }
    function testProposalCleanupAndReproposalCannotReviveOldId() public {
        vm.prank(creator); bytes32 first = c.propose(projectId,reviewer);
        vm.prank(challenger); vm.expectRevert(C.Unauthorized.selector); c.closeProposal(first);
        vm.prank(creator); c.closeProposal(first);
        vm.prank(creator); bytes32 second = c.propose(projectId,reviewer);
        assertTrue(first != second);
        vm.prank(reviewer); vm.expectRevert(C.WrongState.selector); c.accept(first);
        vm.warp(c.review(second).reviewDeadline+1); c.timeoutUnassigned(projectId);
        assertEq(uint256(c.review(second).status),uint256(C.Status.Cancelled));
        assertEq(e.milestone(0).rejections,1); assertEq(staking.totalSlashCredit(),0);
        vm.prank(creator); e.submitEvidence(0,keccak256("retry"),"ipfs://retry");
        vm.prank(creator); bytes32 third = c.propose(projectId,reviewer);
        assertEq(c.review(third).attempt,2); _solvent();
    }
    function testConstructorRejectsZeroPeriodsAndOverlappingResolvers() public {
        vm.expectRevert(C.Invalid.selector); new C(token,0,1,1,1,C.FallbackRule.Uphold,primary,backup);
        vm.expectRevert(C.Invalid.selector); new C(token,1,0,1,1,C.FallbackRule.Uphold,primary,backup);
        address[3] memory duplicate = [primary[0],backup[1],backup[2]];
        vm.expectRevert(C.Invalid.selector); new C(token,1,1,1,1,C.FallbackRule.Uphold,primary,duplicate);
    }
    function testFuzzFinalizationAndChallengeAreExclusive(uint64 delay,bool challenged,bool approved) public {
        bytes32 id = _provisional(approved);
        if (challenged) {
            vm.prank(challenger); c.challenge(id,keccak256("x"),"ipfs://x");
            vm.warp(c.review(id).backupDeadline+1+uint256(delay)); c.finalize(id);
        } else { vm.warp(c.review(id).challengeDeadline+1+uint256(delay)); c.finalize(id); }
        assertEq(staking.activeReviewCount(reviewer),0);
        assertEq(staking.lockedStake(reviewer),0); assertEq(staking.principal(reviewer),400e6);
        assertEq(e.totalEarned(),approved ? 40e6 : 0);
        vm.expectRevert(C.WrongState.selector); c.finalize(id); _solvent();
    }
    function testRuntimeDeadlinesDoNotTruncateAtUint64() public {
        E.Input[] memory inputs = new E.Input[](1);
        inputs[0] = E.Input(1,uint64(type(uint64).max),keccak256("extreme"));
        vm.startPrank(creator);
        (bytes32 id,E extreme) = c.factory().create(keccak256("extreme"),"ipfs://extreme",type(uint64).max-1,2 days,2 days,inputs);
        c.fundBudget(id); vm.stopPrank();
        token.approve(address(extreme),1); extreme.contribute(1); extreme.activate();
        vm.warp(type(uint64).max);
        vm.prank(creator); extreme.submitEvidence(0,keccak256("extreme-evidence"),"ipfs://extreme-evidence");
        vm.prank(creator); bytes32 rid = c.propose(id,reviewer);
        vm.prank(reviewer); c.accept(rid); vm.prank(reviewer); c.decide(rid,false,keccak256("r"));
        vm.warp(c.review(rid).challengeDeadline+1); c.finalize(rid);
        assertTrue(extreme.milestone(0).retryDeadline > type(uint64).max);
        assertEq(staking.totalSlashCredit(),0);
    }
}
