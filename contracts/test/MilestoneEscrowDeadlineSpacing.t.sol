// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

/// @notice M1 deadline spacing (docs/KNOWN_LIMITATIONS.md section 1).
/// @dev Timers are per-escrow immutables R = reviewPeriod and Y = retryPeriod (no separate reviewer-timeout
/// constant; a reviewer timeout is measured against reviewDeadline). Line numbers refer to src/MilestoneEscrow.sol.
///
/// Latest legitimate finalization F of milestone N with submission deadline D[N] (reviewer-timeout path):
///   submit at D[N]                         : allowed while timestamp <= submissionDeadline      (line 306)
///   reviewDeadline1 = D[N] + R             : set on submission                                   (line 315)
///   earliest timeout at D[N] + R + 1       : timeout reverts while timestamp <= reviewDeadline   (line 357)
///   retryDeadline = D[N] + R + 1 + Y       : set on rejection                                    (line 431)
///   resubmit at retryDeadline              : allowed while timestamp <= retryDeadline            (line 308)
///   reviewDeadline2 = D[N] + 2R + Y + 1    : approve allowed while timestamp <= reviewDeadline   (lines 315, 329)
///   finalize in the same second            : finalizeMilestone has no deadline; next -> InProgress
///   => F = D[N] + 2R + Y + 1. (Explicit-reject path gives D[N] + 2R + Y, one second less.)
/// Milestone N+1 is still submittable iff F <= D[N+1] (line 306) and cannot be timed out while
/// timestamp <= D[N+1] (line 350). Rule enforced in the constructor (lines 211-217):
///   D[N+1] >= D[N] + 2R + Y + 1 day        (equality allowed)
/// so 1 day - 1 second is left for late timeout and finalize transactions (review finding F2).
contract MilestoneEscrowDeadlineSpacingTest is TestBase {
    uint256 internal constant UNIT = 1e6;
    uint256 internal constant GOAL = 1_000 * UNIT;
    uint64 internal constant REVIEW_PERIOD = 3 days;
    uint64 internal constant RETRY_PERIOD = 5 days;
    uint64 internal constant MIN_GAP = 2 * REVIEW_PERIOD + RETRY_PERIOD + 1 days;

    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant ALICE = address(0xA11CE);
    address internal constant STRANGER = address(0xBAD);

    MockUSDC internal token;
    uint64 internal fundingDeadline;
    uint64 internal firstDeadline;

    function setUp() public {
        token = new MockUSDC(GOAL);
        fundingDeadline = uint64(block.timestamp + 7 days);
        firstDeadline = uint64(block.timestamp + 30 days);
    }

    /// Former M1 regression: milestone 1's deadline inside milestone 0's review+retry+review window
    /// is now rejected at construction instead of allowing an immediate forced refund later.
    function testNextMilestoneDeadlineInsidePreviousReviewWindowMustNotForceRefund() public {
        uint64 secondDeadline = firstDeadline + 5 days;
        vm.expectRevert(
            abi.encodeWithSelector(
                MilestoneEscrow.DeadlineSpacingTooShort.selector,
                uint256(1),
                uint256(firstDeadline) + MIN_GAP,
                uint256(secondDeadline)
            )
        );
        _deploy(firstDeadline, secondDeadline);
    }

    /// (a) Exact minimum deploys, and the worst-case timeout path still leaves milestone 1 submittable.
    function testSpacingExactlyAtMinimumDeploysAndSurvivesWorstCasePath() public {
        uint64 secondDeadline = firstDeadline + MIN_GAP;
        MilestoneEscrow escrow = _deploy(firstDeadline, secondDeadline);
        assertEq(escrow.milestoneCount(), 2);
        _fundAndActivate(escrow);

        vm.warp(firstDeadline);
        _submit(escrow, 0, "evidence-0a");
        // Reviewer stays silent; the earliest possible timeout is one second after the review deadline.
        vm.warp(firstDeadline + REVIEW_PERIOD + 1);
        vm.prank(STRANGER);
        escrow.processMilestoneTimeout(0);
        vm.warp(firstDeadline + REVIEW_PERIOD + 1 + RETRY_PERIOD);
        _submit(escrow, 0, "evidence-0b");
        vm.warp(firstDeadline + REVIEW_PERIOD + 1 + RETRY_PERIOD + REVIEW_PERIOD);
        vm.prank(REVIEWER);
        escrow.approveMilestone(0);
        escrow.finalizeMilestone(0);

        // The whole buffer except the one second taken by the timeout's strict inequality is left.
        assertEq(secondDeadline - block.timestamp, 1 days - 1);
        assertEq(escrow.currentMilestoneId(), 1);
        vm.prank(STRANGER);
        vm.expectRevert(MilestoneEscrow.DeadlineNotReached.selector);
        escrow.processMilestoneTimeout(1);
        _submit(escrow, 1, "evidence-1");
        assertEq(uint256(escrow.getMilestone(1).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Active));
    }

    /// (b) One second below the minimum reverts with the exact required/actual values.
    function testSpacingOneSecondBelowMinimumReverts() public {
        uint64 secondDeadline = firstDeadline + MIN_GAP - 1;
        vm.expectRevert(
            abi.encodeWithSelector(
                MilestoneEscrow.DeadlineSpacingTooShort.selector,
                uint256(1),
                uint256(firstDeadline) + MIN_GAP,
                uint256(secondDeadline)
            )
        );
        _deploy(firstDeadline, secondDeadline);
    }

    /// (c) A valid schedule completes on the normal approve/finalize path and pays the creator.
    function testValidScheduleCompletesHappyPath() public {
        MilestoneEscrow escrow = _deploy(firstDeadline, firstDeadline + 30 days);
        _fundAndActivate(escrow);

        _submit(escrow, 0, "evidence-0");
        vm.prank(REVIEWER);
        escrow.approveMilestone(0);
        escrow.finalizeMilestone(0);
        _submit(escrow, 1, "evidence-1");
        vm.prank(REVIEWER);
        escrow.approveMilestone(1);
        escrow.finalizeMilestone(1);

        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Completed));
        assertEq(escrow.creatorWithdrawable(), GOAL);
        vm.prank(CREATOR);
        escrow.withdrawReleasedFunds();
        assertEq(token.balanceOf(CREATOR), GOAL);
    }

    function _deploy(uint64 first, uint64 second) internal returns (MilestoneEscrow) {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(400 * UNIT, first, keccak256("criteria-one"));
        inputs[1] = MilestoneEscrow.MilestoneInput(600 * UNIT, second, keccak256("criteria-two"));
        return new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER, GOAL, fundingDeadline, REVIEW_PERIOD, RETRY_PERIOD, inputs
        );
    }

    function _fundAndActivate(MilestoneEscrow escrow) internal {
        token.transfer(ALICE, GOAL);
        vm.prank(ALICE);
        token.approve(address(escrow), GOAL);
        vm.prank(ALICE);
        escrow.contribute(GOAL);
        escrow.activateProject();
    }

    function _submit(MilestoneEscrow escrow, uint256 milestoneId, string memory seed) internal {
        vm.prank(CREATOR);
        escrow.submitEvidence(milestoneId, keccak256(bytes(seed)), string.concat("ipfs://", seed));
    }
}
