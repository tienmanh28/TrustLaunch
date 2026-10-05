// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {CoordinatorFaultRegistry, CoordinatorFaultEscrow} from "./mocks/CoordinatorFaultBindings.sol";

contract ReviewCoordinatorReachabilityTest is TestBase {
    MockUSDC internal token;
    ReviewCoordinator internal coordinator;
    CoordinatorFaultRegistry internal registry;
    CoordinatorFaultEscrow internal escrow;
    address internal reviewer = address(0xa1);
    bytes32 internal projectId;
    bytes32 internal reviewId;

    function setUp() public {
        vm.warp(1000);
        token = new MockUSDC(10000e6);
        registry = new CoordinatorFaultRegistry(token);
        coordinator = new ReviewCoordinator(ProjectRegistry(address(registry)));
        escrow = new CoordinatorFaultEscrow(token, address(this), address(coordinator));
        registry.bind(address(this), address(escrow));
        projectId = registry.ID();
        token.approve(address(coordinator), 20e6);
        coordinator.registerProject(projectId);
        escrow.submit();
        token.transfer(reviewer, 100e6);
        ReviewerStaking staking = coordinator.staking();
        vm.startPrank(reviewer);
        token.approve(address(staking), 100e6);
        staking.stake(100e6);
        vm.stopPrank();
        bytes32 proposal = coordinator.proposeReview(projectId, 0, reviewer);
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        reviewId = coordinator.getProject(projectId).openReview;
    }

    function _unchanged() internal view {
        assertEq(uint256(coordinator.getReview(reviewId).state), uint256(ReviewCoordinator.ReviewState.Accepted));
        assertEq(coordinator.getProject(projectId).reserved, 10e6);
        assertEq(coordinator.rewardCredit(reviewer), 0);
        assertEq(coordinator.staking().lockedStake(reviewer), 100e6);
        assertEq(coordinator.staking().slashCredit(address(this)), 0);
    }

    function testForwardRevertRollsBackAllLedgers() public {
        escrow.configure(1);
        vm.expectRevert(CoordinatorFaultEscrow.ForwardingFailure.selector);
        vm.prank(reviewer);
        coordinator.recordDecision(reviewId, true, keccak256("reason"));
        assertEq(escrow.forwards(), 0);
        _unchanged();
    }

    function testImpossibleForwardPostStateRollsBackCallAndLedgers() public {
        escrow.configure(2);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.EscrowStateMismatch.selector, reviewId));
        vm.prank(reviewer);
        coordinator.recordDecision(reviewId, true, keccak256("reason"));
        assertEq(escrow.forwards(), 0);
        _unchanged();
    }

    function testChangedDeadlineRejectsDecisionAndTimeout() public {
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        escrow.corrupt(2, 0, 1, true);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.StaleSnapshot.selector, reviewId));
        vm.prank(reviewer);
        coordinator.recordDecision(reviewId, true, keccak256("reason"));
        vm.warp(deadline + 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.EscrowStateMismatch.selector, reviewId));
        coordinator.settleTimeout(reviewId);
        _unchanged();
    }

    function testFuzzUnreachableTimeoutState(uint8 stateSeed, uint8 countSeed, uint8 projectSeed) public {
        uint8 state = stateSeed % 7;
        uint8 count = countSeed % 4;
        uint8 project = projectSeed % 4;
        // Reachable reconciliation: active/current Rejected or retry Submitted c1;
        // terminal Failed c1/c2. Approved/Released requires authorized retry record.
        bool reachable = (count == 1 && project == 1 && (state == 4 || state == 2))
            || ((count == 1 || count == 2) && project == 2 && state == 6);
        // Original Submitted c0 is pending; it would call the intentionally reverting fixture.
        if (reachable || (state == 2 && count == 0 && project == 1)) return;
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        escrow.corrupt(state, count, project, false);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.EscrowStateMismatch.selector, reviewId));
        coordinator.settleTimeout(reviewId);
        _unchanged();
    }

    function testForeignReverseBindingRejected() public {
        registry.bind(address(this), address(0x1234));
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidEscrow.selector, projectId, address(escrow)));
        vm.prank(reviewer);
        coordinator.recordDecision(reviewId, true, keccak256("reason"));
        _unchanged();
    }

    function testTimeoutForwardRevertRollsBackAllLedgers() public {
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        vm.expectRevert(CoordinatorFaultEscrow.ForwardingFailure.selector);
        coordinator.settleTimeout(reviewId);
        assertEq(escrow.forwards(), 0);
        assertEq(coordinator.getProject(projectId).openReview, reviewId);
        assertEq(coordinator.totalReserved(), 10e6);
        assertEq(coordinator.totalAvailable(), 10e6);
        assertEq(coordinator.staking().principal(reviewer), 100e6);
        assertEq(coordinator.staking().activeReviewCount(reviewer), 1);
        _unchanged();
    }
}
