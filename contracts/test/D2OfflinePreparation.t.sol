// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @notice Isolated Forge EVM only. Local dependency addresses replace Sepolia wiring.
contract D2OfflinePreparationTest is TestBase {
    function testD2CreationAndHigh1Guards() public {
        vm.warp(1791244800);
        MockUSDC token = new MockUSDC(100e6);
        ProjectRegistry registry = new ProjectRegistry(token);
        ReviewCoordinator coordinator = new ReviewCoordinator(registry);
        address creator = 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce;
        MilestoneEscrow.MilestoneInput[] memory ms = new MilestoneEscrow.MilestoneInput[](1);
        ms[0] = MilestoneEscrow.MilestoneInput(
            1000000, 1793102400, 0xf1bcfb97f306d43d5028afd98d6108d1240604b8e97c79fea8c971e5c2562805
        );
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "phase3-sepolia-d2",
            0x9adf8ef9317143de5a73a2ee5e8ed8bfa0a39921d1c0718d6008ebe9971c6dac,
            "https://d2-metadata.invalid/upload-pending.json",
            address(coordinator),
            1000000,
            1791892800,
            172800,
            172800,
            ms
        );
        assertEq(registry.projectCount(), 0);
        vm.prank(creator);
        (bytes32 id, address deployed) = registry.createProject(input);
        MilestoneEscrow escrow = MilestoneEscrow(deployed);
        assertEq(registry.projectCount(), 1);
        assertEq(id, registry.projectIdFor(creator, "phase3-sepolia-d2"));
        assertEq(escrow.reviewer(), address(coordinator));
        assertEq(escrow.enrollmentRegistry(), address(registry));
        assertEq(uint256(escrow.projectState()), 0);
        assertEq(escrow.milestoneCount(), 1);
        assertEq(uint256(escrow.getMilestone(0).state), 0);
        assertEq(escrow.getMilestone(0).allocation, 1000000);
        assertEq(escrow.getMilestone(0).submissionDeadline, 1793102400);
        assertTrue(!coordinator.getProject(id).exists);
        assertTrue(!coordinator.isEnrolledEscrow(deployed));
        assertEq(token.balanceOf(deployed), 0);
        assertEq(token.balanceOf(address(coordinator)), 0);
        assertEq(token.allowance(creator, address(coordinator)), 0);
        assertEq(coordinator.totalAvailable(), 0);
        assertEq(coordinator.totalReserved(), 0);
        assertEq(coordinator.staking().totalPrincipal(), 0);
        assertEq(escrow.totalContributed(), 0);
        vm.expectRevert(MilestoneEscrow.FundingGoalNotReached.selector);
        escrow.activateProject();
        // Additional local-only fixture. v2 rewrite (G2-H1): v1 accepted the contribution and
        // failed at activation; v2 rejects the contribution before enrollment, with no transfer.
        token.approve(deployed, 1000000);
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        escrow.contribute(1000000);
        assertEq(token.balanceOf(deployed), 0);
        assertEq(escrow.totalContributed(), 0);
        token.transfer(creator, 20e6);
        vm.startPrank(creator);
        token.approve(address(coordinator), 20e6);
        coordinator.registerProject(id);
        vm.stopPrank();
        escrow.contribute(1000000);
        assertTrue(coordinator.isEnrolledEscrow(deployed));
        escrow.activateProject();
        assertEq(escrow.activationDeadline(), 1791892800 + 7 days);
        assertEq(uint256(escrow.projectState()), 1);
        assertEq(uint256(escrow.getMilestone(0).state), 1);
    }
}
