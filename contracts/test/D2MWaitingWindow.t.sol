// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ReviewCoordinatorTest} from "./ReviewCoordinator.t.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";

/// LOCAL REHEARSAL ONLY. No Sepolia RPC, broadcast, or live acceptance.
contract D2MWaitingWindowTest is ReviewCoordinatorTest {
    function testTwoTimeoutsTopUpStrictBoundaryAndSingleSettlement() public {
        bytes32 first = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(first);
        assertEq(staking.principal(reviewer), 90e6);
        assertEq(staking.slashCredit(creator), 10e6);
        _stake(10e6);
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("second"), "ipfs://second");
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        bytes32 second = _accept(_propose(projectId));
        assertEq(coordinator.getReview(second).snapshot.deadline, deadline);
        vm.warp(deadline);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DeadlineNotReached.selector, deadline));
        coordinator.settleTimeout(second);
        assertEq(staking.lockedStake(reviewer), 100e6);
        vm.warp(deadline + 1);
        coordinator.settleTimeout(second);
        assertEq(staking.principal(reviewer), 90e6);
        assertEq(staking.lockedStake(reviewer), 0);
        assertEq(staking.availableStake(reviewer), 90e6);
        assertEq(staking.activeReviewCount(reviewer), 0);
        assertEq(staking.slashCredit(creator), 20e6);
        assertEq(coordinator.rewardCredit(reviewer), 0);
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        assertEq(uint256(escrow.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Failed));
        assertEq(escrow.getMilestone(0).rejectionCount, 2);
        assertEq(escrow.creatorWithdrawable(), 0);
        assertEq(escrow.totalRefunded(), 0);
        assertEq(escrow.refundPool(), escrow.totalContributed() - escrow.totalReleaseCredited());
        assertEq(coordinator.getProject(projectId).available, 20e6);
        assertEq(coordinator.getProject(projectId).reserved, 0);
        assertTrue(!coordinator.getProject(projectId).closed);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, second));
        coordinator.settleTimeout(second);
        assertEq(staking.slashCredit(creator), 20e6);
        _solvent();
    }
}
