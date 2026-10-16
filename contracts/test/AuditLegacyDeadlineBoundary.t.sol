// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @notice Reproductions of unsupported extreme legacy terms, not approved behavior.
/// @dev Phase 3 Coordinator requires fixed 48h terms and is outside this scenario.
contract AuditLegacyDeadlineBoundaryTest is TestBase {
    function funded(uint64 reviewPeriod, uint64 retryPeriod) private returns (MilestoneEscrow escrow) {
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
        escrow.submitEvidence(0, bytes32(uint256(2)), "ipfs://audit-fixture");
    }

    function testAuditExtremeLegacyReviewPeriodTruncatesDeadline() public {
        MilestoneEscrow escrow = funded(type(uint64).max, 10);
        assertEq(escrow.getMilestone(0).reviewDeadline, 999);
        escrow.processMilestoneTimeout(0);
        escrow.submitEvidence(0, bytes32(uint256(3)), "ipfs://audit-retry");
        escrow.processMilestoneTimeout(0);
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        // No time advance was needed despite the declared maximum review period.
        assertEq(block.timestamp, 1000);
    }

    function testAuditExtremeLegacyRetryPeriodTruncatesDeadline() public {
        MilestoneEscrow escrow = funded(1, type(uint64).max);
        vm.warp(1002);
        escrow.processMilestoneTimeout(0);
        assertEq(escrow.getMilestone(0).retryDeadline, 1001);
        escrow.processMilestoneTimeout(0);
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
    }
}
