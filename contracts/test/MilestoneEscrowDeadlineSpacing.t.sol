// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

/// @notice M1 regression (docs/KNOWN_LIMITATIONS.md section 1). Expected to FAIL against the
/// current MilestoneEscrow: absolute deadlines let milestone 0's review/retry/review window
/// consume milestone 1's submission window, so a permissionless timeout makes the project Refundable.
contract MilestoneEscrowDeadlineSpacingTest is TestBase {
    uint256 internal constant UNIT = 1e6;
    uint256 internal constant GOAL = 1_000 * UNIT;
    uint64 internal constant REVIEW_PERIOD = 3 days;
    uint64 internal constant RETRY_PERIOD = 5 days;

    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant ALICE = address(0xA11CE);
    address internal constant STRANGER = address(0xBAD);

    function testNextMilestoneDeadlineInsidePreviousReviewWindowMustNotForceRefund() public {
        MockUSDC token = new MockUSDC(GOAL);
        uint64 fundingDeadline = uint64(block.timestamp + 7 days);
        uint64 firstDeadline = uint64(block.timestamp + 30 days);
        // Inside milestone 0's worst-case window: firstDeadline + review (3d) + retry (5d) + review (3d) = +11d.
        uint64 secondDeadline = firstDeadline + 5 days;

        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(400 * UNIT, firstDeadline, keccak256("criteria-one"));
        inputs[1] = MilestoneEscrow.MilestoneInput(600 * UNIT, secondDeadline, keccak256("criteria-two"));
        MilestoneEscrow escrow = new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER, GOAL, fundingDeadline, REVIEW_PERIOD, RETRY_PERIOD, inputs
        );

        token.transfer(ALICE, GOAL);
        vm.prank(ALICE);
        token.approve(address(escrow), GOAL);
        vm.prank(ALICE);
        escrow.contribute(GOAL);
        escrow.activateProject();

        // Milestone 0: submit at the last allowed second, then use every review/retry window in full.
        vm.warp(firstDeadline);
        vm.prank(CREATOR);
        escrow.submitEvidence(0, keccak256("evidence-0a"), "ipfs://evidence-0a");

        vm.warp(firstDeadline + REVIEW_PERIOD);
        vm.prank(REVIEWER);
        escrow.rejectMilestone(0);

        // Past milestone 0's submission window; creator resubmits at the end of the retry window.
        vm.warp(firstDeadline + REVIEW_PERIOD + RETRY_PERIOD);
        vm.prank(CREATOR);
        escrow.submitEvidence(0, keccak256("evidence-0b"), "ipfs://evidence-0b");

        vm.warp(firstDeadline + REVIEW_PERIOD + RETRY_PERIOD + REVIEW_PERIOD);
        vm.prank(REVIEWER);
        escrow.approveMilestone(0);
        escrow.finalizeMilestone(0);

        // Preconditions: milestone 1 is now current, and its deadline already passed before the creator could act.
        require(escrow.projectState() == MilestoneEscrow.ProjectState.Active, "precondition: project Active");
        require(escrow.currentMilestoneId() == 1, "precondition: milestone 1 current");
        require(block.timestamp > secondDeadline, "precondition: milestone 1 deadline already passed");

        // A stranger triggers the timeout immediately. Outcome is checked via state, not via revert.
        vm.prank(STRANGER);
        (bool timeoutSucceeded,) =
            address(escrow).call(abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (uint256(1))));
        timeoutSucceeded;

        require(
            escrow.projectState() != MilestoneEscrow.ProjectState.Refundable,
            "M1: project became Refundable solely because milestone 1 deadline was unreachable"
        );
    }
}
