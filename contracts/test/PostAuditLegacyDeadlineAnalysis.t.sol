// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @notice Characterization and arithmetic proofs; these do not fix production contracts.
contract PostAuditLegacyDeadlineAnalysisTest is TestBase {
    function prepared(uint64 reviewPeriod, uint64 retryPeriod) private returns (MilestoneEscrow escrow) {
        vm.warp(1000);
        MockUSDC token = new MockUSDC(1e6);
        MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](1);
        milestones[0] = MilestoneEscrow.MilestoneInput(1e6, 1100, bytes32(uint256(1)));
        escrow = new MilestoneEscrow(
            token, address(this), address(0xBEEF), 1e6, 1010, reviewPeriod, retryPeriod, milestones
        );
        token.approve(address(escrow), 1e6);
        escrow.contribute(1e6);
        escrow.activateProject();
        escrow.submitEvidence(0, bytes32(uint256(2)), "ipfs://local-characterization");
    }

    function testPostAuditLastRepresentableReviewDeadlineIsExact() public {
        MilestoneEscrow escrow = prepared(type(uint64).max - 1000, 10);
        assertEq(escrow.getMilestone(0).reviewDeadline, type(uint64).max);
    }

    function testPostAuditFirstOverflowReviewDeadlineIsZero() public {
        MilestoneEscrow escrow = prepared(type(uint64).max - 999, 10);
        assertEq(escrow.getMilestone(0).reviewDeadline, 0);
        escrow.processMilestoneTimeout(0);
        assertEq(escrow.getMilestone(0).retryDeadline, 1010);
    }

    function testPostAuditFixed48HourReviewAndRetryRemainExact() public {
        MilestoneEscrow escrow = prepared(48 hours, 48 hours);
        assertEq(escrow.getMilestone(0).reviewDeadline, 173800);
        vm.warp(173801);
        escrow.processMilestoneTimeout(0);
        assertEq(escrow.getMilestone(0).retryDeadline, 346601);
        vm.warp(346601);
        // Retry remains available exactly at the deadline.
        escrow.submitEvidence(0, bytes32(uint256(3)), "ipfs://local-retry");
        assertEq(escrow.getMilestone(0).reviewDeadline, 519401);
    }

    function testPostAuditDelayedTimeoutCanOverflowEvenSmallRetryPeriod() public {
        MilestoneEscrow escrow = prepared(1, 10);
        // A timeout has no upper bound on when anyone calls it.
        vm.warp(uint256(type(uint64).max) - 5);
        escrow.processMilestoneTimeout(0);
        assertEq(escrow.getMilestone(0).retryDeadline, 4);
        escrow.processMilestoneTimeout(0);
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
    }

    function testPostAuditEarlyRefundIsRealButDoesNotCreateExtraPrincipal() public {
        MilestoneEscrow escrow = prepared(type(uint64).max, 10);
        escrow.processMilestoneTimeout(0);
        escrow.submitEvidence(0, bytes32(uint256(3)), "ipfs://local-retry");
        escrow.processMilestoneTimeout(0);
        assertEq(escrow.creatorWithdrawable(), 0);
        assertEq(escrow.remainingRefundPool(), 1e6);
        escrow.claimRefund();
        assertEq(escrow.totalRefunded(), 1e6);
        assertEq(escrow.remainingRefundPool(), 0);
    }

    function testFuzzPostAuditNarrowingBoundary(uint64 timestamp, uint64 period) public pure {
        uint256 expected = uint256(timestamp) + uint256(period);
        uint64 actual = uint64(expected);
        if (expected <= type(uint64).max) {
            assertEq(actual, expected);
        } else {
            assertEq(actual, expected - (uint256(1) << 64));
            assertTrue(actual < timestamp);
        }
    }
}
