// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

contract MilestoneEscrowFuzzTest is TestBase {
    uint256 internal constant UNIT = 1e6;
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant CAROL = address(0xCA401);

    function testFuzzMultipleContributorsAndAllocationConserveFunds(
        uint96 aliceSeed,
        uint96 bobSeed,
        uint96 carolSeed,
        uint96 allocationSeed
    ) public {
        uint256 aliceAmount = bound(aliceSeed, 1, 300_000 * UNIT);
        uint256 bobAmount = bound(bobSeed, 1, 300_000 * UNIT);
        uint256 carolAmount = bound(carolSeed, 1, 300_000 * UNIT);
        uint256 goal = aliceAmount + bobAmount + carolAmount;
        uint256 firstAllocation = bound(allocationSeed, 1, goal - 1);

        MockUSDC token = new MockUSDC(goal);
        uint64 fundingDeadline = uint64(block.timestamp + 2 days);
        MilestoneEscrow escrow = _deploy(token, goal, firstAllocation, fundingDeadline);
        _fund(token, escrow, ALICE, aliceAmount);
        _fund(token, escrow, BOB, bobAmount);
        _fund(token, escrow, CAROL, carolAmount);
        escrow.activateProject();

        vm.prank(CREATOR);
        escrow.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        vm.prank(REVIEWER);
        escrow.approveMilestone(0);
        escrow.finalizeMilestone(0);

        MilestoneEscrow.Milestone memory second = escrow.getMilestone(1);
        vm.warp(uint256(second.submissionDeadline) + 1);
        escrow.processMilestoneTimeout(1);

        vm.prank(ALICE);
        escrow.claimRefund();
        vm.prank(BOB);
        escrow.claimRefund();
        vm.prank(CAROL);
        escrow.claimRefund();

        assertEq(escrow.totalRefunded(), goal - firstAllocation);
        assertEq(escrow.totalReleaseCredited(), firstAllocation);
        assertEq(escrow.remainingRefundPool(), 0);
        assertEq(token.balanceOf(address(escrow)), firstAllocation);
        assertEq(
            token.balanceOf(address(escrow)) + escrow.totalRefunded() + escrow.totalCreatorWithdrawn(),
            escrow.totalContributed()
        );
    }

    function testFuzzFundingDeadlineBoundary(uint32 offsetSeed) public {
        uint256 offset = bound(offsetSeed, 0, 2);
        uint256 goal = 100 * UNIT;
        MockUSDC token = new MockUSDC(goal);
        uint64 fundingDeadline = uint64(block.timestamp + 10 days);
        MilestoneEscrow escrow = _deploy(token, goal, 40 * UNIT, fundingDeadline);
        token.approve(address(escrow), goal);

        vm.warp(uint256(fundingDeadline) + offset);
        if (offset == 0) {
            escrow.contribute(goal);
            assertEq(escrow.totalContributed(), goal);
        } else {
            vm.expectRevert(MilestoneEscrow.FundingClosed.selector);
            escrow.contribute(goal);
        }
    }

    function testFuzzReviewDeadlineBoundary(uint32 offsetSeed) public {
        uint256 offset = bound(offsetSeed, 0, 2);
        uint256 goal = 100 * UNIT;
        MockUSDC token = new MockUSDC(goal);
        uint64 fundingDeadline = uint64(block.timestamp + 2 days);
        MilestoneEscrow escrow = _deploy(token, goal, 40 * UNIT, fundingDeadline);
        token.approve(address(escrow), goal);
        escrow.contribute(goal);
        escrow.activateProject();
        vm.prank(CREATOR);
        escrow.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        MilestoneEscrow.Milestone memory first = escrow.getMilestone(0);

        vm.warp(uint256(first.reviewDeadline) + offset);
        if (offset == 0) {
            vm.prank(REVIEWER);
            escrow.approveMilestone(0);
            assertEq(uint256(escrow.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Approved));
        } else {
            vm.expectRevert(MilestoneEscrow.DeadlinePassed.selector);
            vm.prank(REVIEWER);
            escrow.approveMilestone(0);
        }
    }

    function _deploy(MockUSDC token, uint256 goal, uint256 firstAllocation, uint64 fundingDeadline)
        internal
        returns (MilestoneEscrow escrow)
    {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(firstAllocation, uint64(block.timestamp + 20 days), keccak256("one"));
        inputs[1] =
            MilestoneEscrow.MilestoneInput(goal - firstAllocation, uint64(block.timestamp + 40 days), keccak256("two"));
        escrow = new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER, goal, fundingDeadline, 2 days, 3 days, inputs
        );
    }

    function _fund(MockUSDC token, MilestoneEscrow escrow, address contributor, uint256 amount) internal {
        token.transfer(contributor, amount);
        vm.startPrank(contributor);
        token.approve(address(escrow), amount);
        escrow.contribute(amount);
        vm.stopPrank();
    }
}
