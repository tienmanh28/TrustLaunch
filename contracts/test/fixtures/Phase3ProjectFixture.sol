// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "../TestBase.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../../src/ReviewerStaking.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";

/// @notice Phase 3 project lifecycle helpers for credential tests. Same create/activate/stake/propose/accept
/// pattern as ReviewCoordinator.t.sol, parameterized by stack so tests can use two independent registries.
abstract contract Phase3ProjectFixture is TestBase {
    struct Stack {
        ProjectRegistry registry;
        ReviewCoordinator coordinator;
        ReviewerStaking staking;
    }

    uint256 internal constant ALLOCATION = 100e6;
    MockUSDC internal token;
    address internal reviewer = address(0xa1);

    function _deployToken() internal {
        token = new MockUSDC(1_000_000e6);
        token.transfer(reviewer, 10_000e6);
    }

    function _deployStack() internal returns (Stack memory s) {
        s.registry = new ProjectRegistry(token);
        s.coordinator = new ReviewCoordinator(s.registry);
        s.staking = s.coordinator.staking();
    }

    function _fund(address account) internal {
        token.transfer(account, 10_000e6);
    }

    /// @dev Milestone i has a 100 mUSDC allocation and deadline now + 10 days * (i + 1).
    function _create(
        Stack memory s,
        address creator,
        string memory slug,
        address projectReviewer,
        uint256 milestones,
        bool enroll
    ) internal returns (bytes32 id, MilestoneEscrow e) {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](milestones);
        for (uint256 i; i < milestones; ++i) {
            inputs[i] = MilestoneEscrow.MilestoneInput(
                ALLOCATION, uint64(block.timestamp + 10 days * (i + 1)), keccak256(abi.encode("criteria", i))
            );
        }
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            slug,
            keccak256("meta"),
            "ipfs://meta",
            projectReviewer,
            ALLOCATION * milestones,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            inputs
        );
        vm.startPrank(creator);
        address deployed;
        (id, deployed) = s.registry.createProject(input);
        e = MilestoneEscrow(deployed);
        if (enroll) {
            token.approve(address(s.coordinator), type(uint256).max);
            s.coordinator.registerProject(id);
        }
        vm.stopPrank();
    }

    function _activate(MilestoneEscrow e) internal {
        uint256 goal = e.fundingGoal();
        token.approve(address(e), goal);
        e.contribute(goal);
        e.activateProject();
    }

    function _stake(Stack memory s) internal {
        if (s.staking.principal(reviewer) >= 100e6) return;
        vm.startPrank(reviewer);
        token.approve(address(s.staking), type(uint256).max);
        s.staking.stake(100e6);
        vm.stopPrank();
    }

    /// @dev Submit, propose, accept, approve through the Coordinator, then finalize one milestone.
    function _approveViaCoordinator(Stack memory s, bytes32 id, MilestoneEscrow e, address creator, uint256 milestone)
        internal
    {
        vm.prank(creator);
        e.submitEvidence(milestone, keccak256(abi.encode("evidence", milestone)), "ipfs://evidence");
        vm.prank(creator);
        bytes32 invitation = s.coordinator.proposeReview(id, milestone, reviewer);
        vm.prank(reviewer);
        s.coordinator.acceptReview(invitation);
        bytes32 reviewId = s.coordinator.getProject(id).openReview;
        vm.prank(reviewer);
        s.coordinator.recordDecision(reviewId, true, keccak256("rationale"));
        e.finalizeMilestone(milestone);
    }

    function _completedProject(Stack memory s, address creator, string memory slug, uint256 milestones)
        internal
        returns (bytes32 id, MilestoneEscrow e)
    {
        (id, e) = _create(s, creator, slug, address(s.coordinator), milestones, true);
        _activate(e);
        _stake(s);
        for (uint256 i; i < milestones; ++i) {
            _approveViaCoordinator(s, id, e, creator, i);
        }
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Completed));
    }
}
