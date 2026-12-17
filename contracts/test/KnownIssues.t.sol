// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// KNOWN-ISSUE TESTS. These assert the CURRENT (buggy) behaviour of the deployed, frozen contracts
// so a regression in the documented boundary is noticed. They do not describe intended behaviour.
// See docs/KNOWN_LIMITATIONS.md (G2-H1 and M1). Both are fixed together in the v2 redeploy; when
// that happens, invert these assertions (the funds must become recoverable / the timeout must not
// fire) instead of deleting the tests. Source: review 2026-12-17 PoCs.

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

/// G2-H1 (HIGH): a Phase 3 escrow accepts contributions before Coordinator enrollment. Once fully
/// funded and not enrolled, activation needs enrollment, refund needs an underfunded goal, and
/// claimRefund needs Refundable, so the funds stay in the escrow.
contract KnownIssueH1Test is TestBase {
    MockUSDC token;
    ProjectRegistry registry;
    ReviewCoordinator coordinator;
    address constant CREATOR = address(0xC0FFEE);
    address constant ALICE = address(0xA11CE);

    function setUp() public {
        vm.warp(1000);
        token = new MockUSDC(1_000_000e6);
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        token.transfer(ALICE, 1_000e6);
        token.transfer(CREATOR, 1_000e6);
    }

    function _create(string memory slug, uint64 reviewPeriod) internal returns (bytes32 id, MilestoneEscrow e) {
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("c"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            slug,
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            reviewPeriod,
            48 hours,
            m
        );
        vm.prank(CREATOR);
        address a;
        (id, a) = registry.createProject(input);
        e = MilestoneEscrow(a);
        assertEq(e.enrollmentRegistry(), address(registry));
    }

    function _fundFully(MilestoneEscrow e) internal {
        vm.startPrank(ALICE);
        token.approve(address(e), 100e6);
        e.contribute(100e6);
        vm.stopPrank();
    }

    function _assertLocked(MilestoneEscrow e) internal {
        vm.warp(block.timestamp + 365 days);
        (bool ok1, bytes memory r1) = address(e).call(abi.encodeWithSignature("activateProject()"));
        assertTrue(!ok1);
        assertEq(keccak256(r1), keccak256(abi.encodeWithSelector(MilestoneEscrow.EnrollmentRequired.selector)));
        (bool ok2, bytes memory r2) = address(e).call(abi.encodeWithSignature("triggerFundingRefund()"));
        assertTrue(!ok2);
        assertEq(keccak256(r2), keccak256(abi.encodeWithSelector(MilestoneEscrow.FundingGoalExceeded.selector)));
        vm.prank(ALICE);
        (bool ok3,) = address(e).call(abi.encodeWithSignature("claimRefund()"));
        assertTrue(!ok3);
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Funding));
        assertEq(token.balanceOf(address(e)), 100e6);
    }

    /// Case A: the creator never calls coordinator.registerProject. Contributors cannot recover alone.
    function test_KnownIssue_H1_FundedUnenrolledLocksFunds() public {
        (, MilestoneEscrow e) = _create("never-enrolls", 48 hours);
        _fundFully(e);
        _assertLocked(e);
    }

    /// Case B: escrow terms the Coordinator rejects; enrollment is impossible for everyone, forever.
    function test_KnownIssue_H1_UnsupportedTermsLockFundsForever() public {
        (bytes32 id, MilestoneEscrow e) = _create("bad-terms", 72 hours);
        _fundFully(e);
        vm.startPrank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);
        (bool ok, bytes memory r) =
            address(coordinator).call(abi.encodeWithSelector(coordinator.registerProject.selector, id));
        vm.stopPrank();
        assertTrue(!ok);
        assertEq(
            keccak256(r), keccak256(abi.encodeWithSelector(ReviewCoordinator.UnsupportedProjectTerms.selector, id))
        );
        _assertLocked(e);
    }

    /// Boundary of case A: only the creator can release the funds, by enrolling late and activating.
    function test_KnownIssue_H1_CaseA_OnlyCreatorEnrollmentReleasesFunds() public {
        (bytes32 id, MilestoneEscrow e) = _create("late-enroll", 48 hours);
        _fundFully(e);
        vm.warp(block.timestamp + 30 days);
        vm.startPrank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);
        coordinator.registerProject(id);
        vm.stopPrank();
        e.activateProject();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Active));
    }
}

/// M1 (MEDIUM): the constructor only requires strictly increasing milestone deadlines. A next
/// deadline closer than 2*review + retry lets a stranger time out a milestone the creator never
/// had time to start, forcing Refundable without creator fault.
contract KnownIssueM1Test is TestBase {
    uint256 constant GOAL = 1_000e6;
    uint64 constant R = 48 hours; // ReviewCoordinator.REVIEW_PERIOD
    uint64 constant Y = 48 hours; // ReviewCoordinator.RETRY_PERIOD
    address constant CREATOR = address(0xC0FFEE);
    address constant REVIEWER = address(0xBEEF);
    address constant ALICE = address(0xA11CE);
    address constant STRANGER = address(0xBAD);

    function test_KnownIssue_M1_TightDeadlinesForceRefundWithoutCreatorFault() public {
        MockUSDC token = new MockUSDC(GOAL);
        uint64 fd = uint64(block.timestamp + 1 days);
        uint64 d0 = uint64(block.timestamp + 10 days);
        uint64 d1 = d0 + 1 hours; // accepted: only strict increase is checked
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](2);
        m[0] = MilestoneEscrow.MilestoneInput(400e6, d0, keccak256("c0"));
        m[1] = MilestoneEscrow.MilestoneInput(600e6, d1, keccak256("c1"));
        MilestoneEscrow e = new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, R, Y, m);
        token.transfer(ALICE, GOAL);
        vm.startPrank(ALICE);
        token.approve(address(e), GOAL);
        e.contribute(GOAL);
        vm.stopPrank();
        e.activateProject();
        // Creator submits exactly at D0; the reviewer approves at the last allowed second.
        vm.warp(d0);
        vm.prank(CREATOR);
        e.submitEvidence(0, keccak256("ev0"), "ipfs://ev0");
        vm.warp(d0 + R);
        vm.prank(REVIEWER);
        e.approveMilestone(0);
        e.finalizeMilestone(0);
        // Milestone 1 starts already past its deadline: a stranger makes the project Refundable.
        assertTrue(block.timestamp > d1);
        vm.prank(STRANGER);
        e.processMilestoneTimeout(1);
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
    }
}
