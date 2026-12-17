// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {SafeTransferLib} from "../src/libraries/SafeTransferLib.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

contract ReviewCoordinatorTest is TestBase {
    MockUSDC internal token;
    ProjectRegistry internal registry;
    ReviewCoordinator internal coordinator;
    ReviewerStaking internal staking;
    address internal creator = address(0xc1);
    address internal reviewer = address(0xa1);
    bytes32 internal projectId;
    MilestoneEscrow internal escrow;

    function setUp() public {
        vm.warp(1000);
        token = new MockUSDC(1_000_000e6);
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        staking = coordinator.staking();
        token.transfer(creator, 10_000e6);
        token.transfer(reviewer, 10_000e6);
        (projectId, escrow) = _create("project-one", true);
        _activate(escrow);
    }

    function _create(string memory slug, bool enroll) internal returns (bytes32 id, MilestoneEscrow e) {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("criteria"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            slug,
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            inputs
        );
        vm.startPrank(creator);
        address deployed;
        (id, deployed) = registry.createProject(input);
        e = MilestoneEscrow(deployed);
        if (enroll) {
            token.approve(address(coordinator), type(uint256).max);
            coordinator.registerProject(id);
        }
        vm.stopPrank();
    }

    function _activate(MilestoneEscrow e) internal {
        token.approve(address(e), 100e6);
        e.contribute(100e6);
        e.activateProject();
        vm.prank(creator);
        e.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
    }

    function _stake(uint256 amount) internal {
        vm.startPrank(reviewer);
        token.approve(address(staking), type(uint256).max);
        staking.stake(amount);
        vm.stopPrank();
    }

    function _propose(bytes32 id) internal returns (bytes32 proposal) {
        vm.prank(creator);
        proposal = coordinator.proposeReview(id, 0, reviewer);
    }

    function _accept(bytes32 proposal) internal returns (bytes32 id) {
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        id = coordinator.getProject(projectId).openReview;
    }

    function _acceptedReview() internal returns (bytes32 id) {
        _stake(100e6);
        id = _accept(_propose(projectId));
    }

    function _solvent() internal view {
        assertEq(
            token.balanceOf(address(coordinator)),
            coordinator.totalAvailable() + coordinator.totalReserved() + coordinator.totalRefundable()
                + coordinator.totalRewardCredit()
        );
        assertEq(token.balanceOf(address(staking)), staking.totalPrincipal() + staking.totalSlashCredit());
    }

    function testInvitationIneligibleThenTopUpAndAccept() public {
        bytes32 proposal = _propose(projectId);
        assertEq(staking.lockedStake(reviewer), 0);
        assertEq(staking.activeReviewCount(reviewer), 0);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.IneligibleReviewer.selector, reviewer));
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        assertTrue(coordinator.getProposal(projectId).open);
        assertEq(coordinator.getProject(projectId).reserved, 10e6);
        _stake(100e6);
        _accept(proposal);
        assertEq(staking.lockedStake(reviewer), 100e6);
        assertEq(staking.activeReviewCount(reviewer), 1);
        _solvent();
    }

    function testWithdrawalAfterProposalRecheckedAtAcceptance() public {
        _stake(100e6);
        bytes32 proposal = _propose(projectId);
        vm.prank(reviewer);
        staking.requestWithdraw(1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InsufficientAvailableStake.selector, 100e6, 100e6 - 1));
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        assertEq(staking.lockedStake(reviewer), 0);
        assertTrue(coordinator.getProposal(projectId).open);
        vm.prank(reviewer);
        staking.cancelWithdraw();
        _accept(proposal);
        _solvent();
    }

    function testAcceptanceFirstPreventsWithdrawalOfBond() public {
        _acceptedReview();
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InsufficientAvailableStake.selector, 1, 0));
        vm.prank(reviewer);
        staking.requestWithdraw(1);
    }

    function testCapacityIsOnlyCheckedAtAcceptance() public {
        _stake(500e6);
        for (uint256 i; i < 4; ++i) {
            bytes32 id;
            MilestoneEscrow e;
            if (i == 0) {
                id = projectId;
                e = escrow;
            } else {
                (id, e) = _create(i == 1 ? "project-two" : i == 2 ? "project-three" : "project-four", true);
                _activate(e);
            }
            bytes32 invitation = _propose(id);
            vm.prank(reviewer);
            coordinator.acceptReview(invitation);
        }
        (bytes32 fifth, MilestoneEscrow e5) = _create("project-five", true);
        _activate(e5);
        bytes32 proposal = _propose(fifth);
        vm.expectRevert(ReviewerStaking.CapacityExceeded.selector);
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        assertEq(staking.activeReviewCount(reviewer), 4);
        _solvent();
    }

    function testInsufficientAvailableWithAnotherLockStillAllowsProposal() public {
        _acceptedReview();
        (bytes32 second, MilestoneEscrow e) = _create("project-two", true);
        _activate(e);
        bytes32 proposal = _propose(second);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InsufficientAvailableStake.selector, 100e6, 0));
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
    }

    function testApproveRewardReleaseAndRefund() public {
        bytes32 id = _acceptedReview();
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, keccak256("rationale"));
        assertEq(uint256(escrow.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Approved));
        assertEq(staking.lockedStake(reviewer), 0);
        assertEq(coordinator.rewardCredit(reviewer), 10e6);
        vm.prank(reviewer);
        coordinator.claimRewards();
        escrow.finalizeMilestone(0);
        coordinator.closeProjectBudget(projectId);
        assertEq(coordinator.getProject(projectId).refundable, 10e6);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
        _solvent();
        vm.expectRevert(ReviewCoordinator.NothingToClaim.selector);
        vm.prank(reviewer);
        coordinator.claimRewards();
    }

    function testRejectRetrySameEvidenceDistinctIdAndSecondReject() public {
        bytes32 first = _acceptedReview();
        vm.prank(reviewer);
        coordinator.recordDecision(first, false, keccak256("reason"));
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        bytes32 second = _accept(_propose(projectId));
        assertTrue(first != second);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DuplicateDecision.selector, first));
        vm.prank(reviewer);
        coordinator.recordDecision(first, true, keccak256("reason"));
        vm.prank(reviewer);
        coordinator.recordDecision(second, false, keccak256("reason"));
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        assertEq(coordinator.rewardCredit(reviewer), 20e6);
        coordinator.closeProjectBudget(projectId);
        _solvent();
    }

    function testTimeoutGatewayFirstExactlyOnce() public {
        bytes32 id = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(id);
        assertEq(staking.principal(reviewer), 90e6);
        assertEq(staking.slashCredit(creator), 10e6);
        assertEq(coordinator.getProject(projectId).available, 20e6);
        assertEq(coordinator.rewardCredit(reviewer), 0);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, id));
        coordinator.settleTimeout(id);
        _solvent();
    }

    function testDirectTimeoutThenRetryDoesNotMutateNewSubmission() public {
        bytes32 id = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        escrow.processMilestoneTimeout(0);
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("new evidence"), "ipfs://new");
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        coordinator.settleTimeout(id);
        assertEq(uint256(escrow.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
        assertEq(escrow.getMilestone(0).reviewDeadline, deadline);
        assertEq(escrow.getMilestone(0).evidenceHash, keccak256("new evidence"));
        _solvent();
    }

    function testDirectTimeoutThenMissedRetryReconcilesTerminal() public {
        bytes32 id = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        escrow.processMilestoneTimeout(0);
        vm.warp(escrow.getMilestone(0).retryDeadline + 1);
        escrow.processMilestoneTimeout(0);
        coordinator.settleTimeout(id);
        coordinator.closeProjectBudget(projectId);
        _solvent();
    }

    function testSecondAttemptDirectTimeout() public {
        bytes32 first = _acceptedReview();
        vm.prank(reviewer);
        coordinator.recordDecision(first, false, keccak256("reason"));
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("second"), "ipfs://second");
        bytes32 second = _accept(_propose(projectId));
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        escrow.processMilestoneTimeout(0);
        coordinator.settleTimeout(second);
        coordinator.closeProjectBudget(projectId);
        assertEq(staking.slashCredit(creator), 10e6);
        _solvent();
    }

    function testCancelReproposeStaleNonceAndWrongCaller() public {
        bytes32 old = _propose(projectId);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.Unauthorized.selector, address(this)));
        coordinator.cancelProposal(old);
        vm.prank(creator);
        coordinator.cancelProposal(old);
        bytes32 fresh = _propose(projectId);
        assertTrue(old != fresh);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.StaleProposal.selector, old));
        vm.prank(reviewer);
        coordinator.acceptReview(old);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.NotProposedReviewer.selector, fresh, address(this)));
        coordinator.acceptReview(fresh);
        _solvent();
    }

    function testAcceptBoundaryAndExpiryBoundary() public {
        _stake(100e6);
        bytes32 proposal = _propose(projectId);
        uint256 acceptBy = coordinator.getProposal(projectId).acceptBy;
        vm.warp(acceptBy);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DeadlineNotReached.selector, acceptBy));
        coordinator.expireProposal(proposal);
        _accept(proposal);
    }

    function testExpiryReturnsReservationWithoutSlash() public {
        bytes32 proposal = _propose(projectId);
        vm.warp(coordinator.getProposal(projectId).acceptBy + 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                ReviewCoordinator.AssignmentExpired.selector, coordinator.getProposal(projectId).acceptBy
            )
        );
        vm.prank(reviewer);
        coordinator.acceptReview(proposal);
        coordinator.expireProposal(proposal);
        assertEq(coordinator.getProject(projectId).available, 20e6);
        assertEq(staking.slashCredit(creator), 0);
        _solvent();
    }

    function testStaleProposalExpiresAfterDirectTimeout() public {
        bytes32 proposal = _propose(projectId);
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        escrow.processMilestoneTimeout(0);
        coordinator.expireProposal(proposal);
        _solvent();
    }

    function testMinimumTimeEqualityAndSameTimestampAccept() public {
        _stake(100e6);
        vm.warp(escrow.getMilestone(0).reviewDeadline - 24 hours);
        bytes32 proposal = _propose(projectId);
        assertEq(coordinator.getProposal(projectId).acceptBy, block.timestamp);
        _accept(proposal);
    }

    function testInsufficientReviewWindow() public {
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        vm.warp(deadline - 24 hours + 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InsufficientReviewTime.selector, deadline));
        _propose(projectId);
    }

    function testDecisionAtDeadlineTimeoutAfterDeadline() public {
        bytes32 id = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DeadlineNotReached.selector, block.timestamp));
        coordinator.settleTimeout(id);
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, keccak256("reason"));
        vm.warp(block.timestamp + 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, id));
        coordinator.settleTimeout(id);
    }

    function testLateDecisionBeforeKeeperFails() public {
        bytes32 id = _acceptedReview();
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        vm.warp(deadline + 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.ReviewExpired.selector, deadline));
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, keccak256("reason"));
        coordinator.settleTimeout(id);
    }

    function testWrongReviewerAndEmptyRationaleFail() public {
        bytes32 id = _acceptedReview();
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.NotAssignedReviewer.selector, id, address(this)));
        coordinator.recordDecision(id, true, keccak256("reason"));
        vm.expectRevert(ReviewCoordinator.InvalidRationaleHash.selector);
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, 0);
    }

    function testCreatorAndForbiddenCandidatesFail() public {
        address[5] memory candidates = [address(0), creator, address(escrow), address(coordinator), address(staking)];
        for (uint256 i; i < candidates.length; ++i) {
            vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidReviewer.selector, candidates[i]));
            vm.prank(creator);
            coordinator.proposeReview(projectId, 0, candidates[i]);
        }
    }

    function testNoCancelOrCloseAccepted() public {
        _stake(100e6);
        bytes32 proposal = _propose(projectId);
        _accept(proposal);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.StaleProposal.selector, proposal));
        vm.prank(creator);
        coordinator.cancelProposal(proposal);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.OutstandingReview.selector, projectId));
        coordinator.closeProjectBudget(projectId);
    }

    // v2 rewrite (G2-H1): v1 let contribute succeed before enrollment and only activation failed.
    // v2 rejects the contribution itself, so an unenrolled escrow never holds funds.
    function testAtomicRegistrationFailureAndContributionRequiresEnrollment() public {
        (bytes32 id, MilestoneEscrow e) = _create("unregistered", false);
        vm.prank(creator);
        token.approve(address(coordinator), 0);
        vm.expectRevert(SafeTransferLib.TokenCallFailed.selector);
        vm.prank(creator);
        coordinator.registerProject(id);
        assertTrue(!coordinator.getProject(id).exists);
        assertTrue(!coordinator.isEnrolledEscrow(address(e)));
        token.approve(address(e), 100e6);
        // Permissionless direct callers (including stale frontend calldata) fail before any transfer.
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(100e6);
        assertEq(token.balanceOf(address(e)), 0);
        assertEq(e.totalContributed(), 0);
        assertEq(uint256(e.projectState()), 0);
        assertEq(uint256(e.getMilestone(0).state), 0);
        // Unfunded, so activation fails on funding before it reaches the enrollment check.
        vm.expectRevert(MilestoneEscrow.FundingGoalNotReached.selector);
        vm.prank(address(0xbad));
        e.activateProject();
        vm.prank(creator);
        token.approve(address(coordinator), 20e6);
        assertTrue(!coordinator.isEnrolledEscrow(address(e)));
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(100e6);
        vm.prank(creator);
        coordinator.registerProject(id);
        assertTrue(coordinator.isEnrolledEscrow(address(e)));
        assertEq(uint256(e.projectState()), 0);
        assertEq(uint256(e.getMilestone(0).state), 0);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadyRegistered.selector, id));
        vm.prank(creator);
        coordinator.registerProject(id);
        e.contribute(100e6);
        assertEq(e.totalContributed(), 100e6);
        vm.prank(address(0xbad));
        e.activateProject();
        assertEq(uint256(e.projectState()), 1);
        assertEq(uint256(e.getMilestone(0).state), 1);
    }

    // v2 rewrite (G2-H1): v1 checked another escrow's acknowledgement at activation; v2 checks it at
    // contribution, and the acknowledgement of `escrow` still cannot be borrowed.
    function testRawContributionCannotBorrowAnotherEscrowsAcknowledgement() public {
        (, MilestoneEscrow e) = _create("raw-unenrolled", false);
        assertTrue(coordinator.isEnrolledEscrow(address(escrow)));
        assertTrue(!coordinator.isEnrolledEscrow(address(e)));
        token.approve(address(e), 100e6);
        (bool ok, bytes memory reason) = address(e).call(abi.encodeWithSignature("contribute(uint256)", 100e6));
        assertTrue(!ok);
        assertEq(keccak256(reason), keccak256(abi.encodeWithSelector(MilestoneEscrow.EnrollmentRequired.selector)));
        assertEq(token.balanceOf(address(e)), 0);
        assertEq(uint256(e.projectState()), 0);
        assertEq(uint256(e.getMilestone(0).state), 0);
    }

    function testThirdPartyCannotAcknowledgeEnrollment() public {
        (bytes32 id, MilestoneEscrow e) = _create("third-party-enroll", false);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.Unauthorized.selector, address(0xbad)));
        vm.prank(address(0xbad));
        coordinator.registerProject(id);
        assertTrue(!coordinator.isEnrolledEscrow(address(e)));
        assertTrue(!coordinator.getProject(id).exists);
    }

    function testEnrollmentAndFundingRemainSeparateFromActivation() public {
        (bytes32 id, MilestoneEscrow e) = _create("enrolled-unfunded", true);
        assertTrue(coordinator.isEnrolledEscrow(address(e)));
        assertEq(e.enrollmentRegistry(), address(registry));
        assertEq(uint256(e.projectState()), 0);
        assertEq(uint256(e.getMilestone(0).state), 0);
        vm.expectRevert(MilestoneEscrow.FundingGoalNotReached.selector);
        e.activateProject();
        token.approve(address(e), 100e6);
        e.contribute(100e6);
        assertEq(uint256(e.projectState()), 0);
        assertEq(uint256(e.getMilestone(0).state), 0);
        e.activateProject();
        assertEq(uint256(e.projectState()), 1);
        assertTrue(coordinator.getProject(id).exists);
    }

    function testCoordinatorBoundToAnotherRegistryCannotCreate() public {
        coordinator = new ReviewCoordinator(new ProjectRegistry(token));
        vm.expectRevert(MilestoneEscrow.InvalidCoordinatorBinding.selector);
        _create("wrong-binding", false);
    }

    function testFundingFailureFullBudgetRefund() public {
        (bytes32 id, MilestoneEscrow e) = _create("funding-fails", true);
        vm.warp(e.fundingDeadline() + 1);
        e.triggerFundingRefund();
        coordinator.closeProjectBudget(id);
        assertEq(coordinator.getProject(id).refundable, 20e6);
        vm.prank(creator);
        coordinator.claimProjectRefund(id);
        _solvent();
    }

    function testExtremeTimestampFailsClosed() public {
        vm.warp(type(uint64).max - 96 hours + 1);
        vm.expectRevert(ReviewCoordinator.TimestampOverflow.selector);
        _propose(projectId);
    }

    function testFuzzAdmissionWindow(uint256 elapsed) public {
        elapsed = bound(elapsed, 0, 24 hours);
        _stake(100e6);
        vm.warp(block.timestamp + elapsed);
        bytes32 proposal = _propose(projectId);
        ReviewCoordinator.Proposal memory p = coordinator.getProposal(projectId);
        assertTrue(p.acceptBy <= p.snapshot.deadline - 24 hours);
        _accept(proposal);
        _solvent();
    }

    function testRejectThenApprovePreservesContributorAllocation() public {
        bytes32 first = _acceptedReview();
        vm.prank(reviewer);
        coordinator.recordDecision(first, false, keccak256("reason"));
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("second"), "ipfs://second");
        bytes32 second = _accept(_propose(projectId));
        vm.prank(reviewer);
        coordinator.recordDecision(second, true, keccak256("reason"));
        escrow.finalizeMilestone(0);
        uint256 beforeBalance = token.balanceOf(creator);
        vm.prank(creator);
        escrow.withdrawReleasedFunds();
        assertEq(token.balanceOf(creator) - beforeBalance, 100e6);
        assertEq(escrow.totalCreatorWithdrawn(), 100e6);
        assertEq(coordinator.rewardCredit(reviewer), 20e6);
        coordinator.closeProjectBudget(projectId);
        _solvent();
    }

    function testTwoTimeoutsContributorRefundAndSeparateSlashClaim() public {
        bytes32 first = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(first);
        _stake(10e6);
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("second"), "ipfs://second");
        bytes32 second = _accept(_propose(projectId));
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(second);
        uint256 beforeBalance = token.balanceOf(address(this));
        escrow.claimRefund();
        assertEq(token.balanceOf(address(this)) - beforeBalance, 100e6);
        assertEq(staking.slashCredit(creator), 20e6);
        vm.prank(creator);
        staking.claimSlashCredit();
        coordinator.closeProjectBudget(projectId);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
        _solvent();
    }

    function testDuplicateRegistrationAndLiveCloseFail() public {
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadyRegistered.selector, projectId));
        vm.prank(creator);
        coordinator.registerProject(projectId);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.ProjectNotTerminal.selector, projectId));
        coordinator.closeProjectBudget(projectId);
    }

    function testProposalRequiresCreatorAndEmptySlot() public {
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.Unauthorized.selector, address(this)));
        coordinator.proposeReview(projectId, 0, reviewer);
        _propose(projectId);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.OutstandingReview.selector, projectId));
        _propose(projectId);
    }

    function testPolicyHashAndChildBinding() public view {
        assertEq(staking.coordinator(), address(coordinator));
        assertEq(address(staking.token()), address(token));
        bytes32 expected = keccak256(
            bytes.concat(
                abi.encode(block.chainid, address(coordinator), address(staking), address(registry), address(token)),
                abi.encode(uint256(100e6), uint256(100e6), uint256(10e6), uint256(10e6), uint256(48 hours)),
                abi.encode(uint256(24 hours), uint256(24 hours), uint256(4), uint256(48 hours), uint256(48 hours))
            )
        );
        assertEq(coordinator.policyHash(), expected);
    }

    function testWrongEscrowReviewerCannotEnroll() public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("criteria"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "legacy-project",
            keccak256("meta"),
            "ipfs://meta",
            reviewer,
            100e6,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            inputs
        );
        vm.prank(creator);
        (bytes32 id, address deployed) = registry.createProject(input);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidEscrow.selector, id, deployed));
        vm.prank(creator);
        coordinator.registerProject(id);
        assertTrue(!coordinator.getProject(id).exists);
    }

    // v2 rewrite (G2-H1 layer 2): v1 created the escrow and refused it only at registerProject
    // (UnsupportedProjectTerms). v2 refuses the escrow at creation, for review and retry mismatches.
    function testUnsupportedPeriodsCannotBeCreated() public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("criteria"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "wrong-period",
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            1,
            48 hours,
            inputs
        );
        uint256 countBefore = registry.projectCount();
        vm.expectRevert(MilestoneEscrow.UnsupportedCoordinatorTerms.selector);
        vm.prank(creator);
        registry.createProject(input);
        input.reviewPeriod = 48 hours;
        input.retryPeriod = 1;
        vm.expectRevert(MilestoneEscrow.UnsupportedCoordinatorTerms.selector);
        vm.prank(creator);
        registry.createProject(input);
        assertEq(registry.projectCount(), countBefore);
    }

    function testTwoMilestonesSequentialReviewAndExactFullBudget() public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(40e6, uint64(block.timestamp + 10 days), keccak256("criteria0"));
        inputs[1] = MilestoneEscrow.MilestoneInput(60e6, uint64(block.timestamp + 20 days), keccak256("criteria1"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "two-milestones",
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            inputs
        );
        vm.startPrank(creator);
        (bytes32 id, address deployed) = registry.createProject(input);
        coordinator.registerProject(id);
        vm.stopPrank();
        assertEq(coordinator.getProject(id).available, 40e6);
        MilestoneEscrow e = MilestoneEscrow(deployed);
        _activate(e);
        _stake(100e6);
        for (uint256 i; i < 2; i++) {
            if (i == 1) {
                vm.prank(creator);
                e.submitEvidence(i, keccak256("second milestone"), "ipfs://second");
            }
            vm.prank(creator);
            bytes32 invitation = coordinator.proposeReview(id, i, reviewer);
            vm.prank(reviewer);
            coordinator.acceptReview(invitation);
            bytes32 reviewId = coordinator.getProject(id).openReview;
            assertEq(
                reviewId,
                keccak256(abi.encode(block.chainid, address(coordinator), address(registry), id, deployed, i, uint8(1)))
            );
            if (i == 1) {
                bytes32 previous = coordinator.reviewIdFor(id, 0, 1);
                vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, previous));
                coordinator.settleTimeout(previous);
                vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DuplicateDecision.selector, previous));
                vm.prank(reviewer);
                coordinator.recordDecision(previous, false, keccak256("stale milestone"));
                assertEq(coordinator.getProject(id).openReview, reviewId);
                assertEq(coordinator.getProject(id).reserved, 10e6);
                assertEq(staking.lockedStake(reviewer), 100e6);
                assertEq(uint256(e.getMilestone(1).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
            }
            vm.prank(reviewer);
            coordinator.recordDecision(reviewId, true, keccak256("reason"));
            e.finalizeMilestone(i);
        }
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Completed));
        assertEq(e.creatorWithdrawable(), 100e6);
        assertEq(coordinator.rewardCredit(reviewer), 20e6);
        coordinator.closeProjectBudget(id);
        assertEq(coordinator.getProject(id).refundable, 20e6);
        _solvent();
    }

    function testInvalidConstructorAndUnknownProject() public {
        try new ReviewCoordinator(ProjectRegistry(address(0))) {
            revert("coordinator accepted zero registry");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ReviewCoordinator.InvalidBinding.selector));
        }
        try new ReviewCoordinator(ProjectRegistry(address(0x123))) {
            revert("coordinator accepted codeless registry");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ReviewCoordinator.InvalidBinding.selector));
        }
        bytes32 unknown = keccak256("unknown");
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.UnknownProject.selector, unknown));
        coordinator.registerProject(unknown);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidProject.selector, unknown));
        coordinator.proposeReview(unknown, 0, reviewer);
    }

    function testCanonicalProposalAcceptanceAndSettlementEvents() public {
        _stake(100e6);
        bytes32 id = coordinator.reviewIdFor(projectId, 0, 1);
        bytes32 expectedProposal = keccak256(abi.encode(block.chainid, address(coordinator), id, uint256(1)));
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        vm.expectEmit(true, true, true, true, address(coordinator));
        emit ReviewCoordinator.ReviewProposed(
            expectedProposal,
            id,
            reviewer,
            projectId,
            0,
            1,
            1,
            block.timestamp + 24 hours,
            deadline,
            keccak256("evidence"),
            keccak256("criteria")
        );
        assertEq(_propose(projectId), expectedProposal);
        vm.expectEmit(true, true, true, true, address(coordinator));
        emit ReviewCoordinator.ReviewAccepted(id, expectedProposal, reviewer, projectId, 0, 1, deadline);
        _accept(expectedProposal);
        vm.expectEmit(true, true, true, true, address(coordinator));
        emit ReviewCoordinator.DecisionForwarded(id, reviewer, address(escrow), true, keccak256("reason"));
        vm.expectEmit(true, true, true, true, address(coordinator));
        emit ReviewCoordinator.ReviewSettled(
            id, reviewer, projectId, ReviewCoordinator.ReviewState.DecidedApprove, 10e6, 0, 100e6
        );
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, keccak256("reason"));
    }

    function testFuzzDeadlineOrderingHasOneTerminalOutcome(uint8 seed, bool timeoutFirst) public {
        bytes32 id = _acceptedReview();
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        uint256 timestamp = deadline - 1 + seed % 3;
        vm.warp(timestamp);
        if (timestamp <= deadline) {
            if (timeoutFirst) {
                vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.DeadlineNotReached.selector, deadline));
                coordinator.settleTimeout(id);
            }
            vm.prank(reviewer);
            coordinator.recordDecision(id, true, keccak256("reason"));
            vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, id));
            coordinator.settleTimeout(id);
            assertEq(coordinator.rewardCredit(reviewer), 10e6);
            assertEq(staking.slashCredit(creator), 0);
        } else {
            if (!timeoutFirst) {
                vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.ReviewExpired.selector, deadline));
                vm.prank(reviewer);
                coordinator.recordDecision(id, true, keccak256("reason"));
            }
            coordinator.settleTimeout(id);
            vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, id));
            vm.prank(reviewer);
            coordinator.recordDecision(id, true, keccak256("reason"));
            assertEq(coordinator.rewardCredit(reviewer), 0);
            assertEq(staking.slashCredit(creator), 10e6);
        }
        assertEq(staking.lockedStake(reviewer), 0);
        assertEq(staking.activeReviewCount(reviewer), 0);
        _solvent();
    }

    function testOldTimeoutReplayCannotMutateAcceptedRetry() public {
        bytes32 first = _acceptedReview();
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(first);
        _stake(10e6);
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("retry"), "ipfs://retry");
        bytes32 second = _accept(_propose(projectId));
        uint256 deadline = escrow.getMilestone(0).reviewDeadline;
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, first));
        coordinator.settleTimeout(first);
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.AlreadySettled.selector, first));
        vm.prank(reviewer);
        coordinator.recordDecision(first, true, keccak256("reason"));
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.Unauthorized.selector, reviewer));
        vm.prank(reviewer);
        staking.settleLock(first, false);
        vm.expectRevert(ReviewCoordinator.NothingToClaim.selector);
        vm.prank(reviewer);
        coordinator.claimRewards();
        assertEq(coordinator.getProject(projectId).openReview, second);
        assertEq(uint256(coordinator.getReview(second).state), uint256(ReviewCoordinator.ReviewState.Accepted));
        assertEq(escrow.getMilestone(0).reviewDeadline, deadline);
        assertEq(escrow.getMilestone(0).evidenceHash, keccak256("retry"));
        assertEq(staking.lockedStake(reviewer), 100e6);
        assertEq(staking.slashCredit(creator), 10e6);
        _solvent();
    }

    function testCrossProjectSlashPendingWithdrawalAndCapacityReuse() public {
        _stake(250e6);
        bytes32 first = _accept(_propose(projectId));
        (bytes32 other, MilestoneEscrow e) = _create("other-project", true);
        _activate(e);
        bytes32 invitation = _propose(other);
        vm.prank(reviewer);
        coordinator.acceptReview(invitation);
        bytes32 second = coordinator.getProject(other).openReview;
        assertTrue(first != second);
        vm.prank(reviewer);
        staking.requestWithdraw(50e6);
        vm.warp(escrow.getMilestone(0).reviewDeadline + 1);
        coordinator.settleTimeout(first);
        assertEq(staking.principal(reviewer), 240e6);
        assertEq(staking.lockedStake(reviewer), 100e6);
        assertEq(staking.pendingWithdrawal(reviewer), 50e6);
        assertEq(staking.availableStake(reviewer), 90e6);
        assertEq(coordinator.getProject(other).openReview, second);
        assertEq(coordinator.getProject(other).reserved, 10e6);
        assertEq(uint256(e.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
        vm.prank(reviewer);
        staking.withdraw();
        coordinator.settleTimeout(second);
        assertEq(staking.principal(reviewer), 180e6);
        assertEq(staking.remainingCapacity(reviewer), 1);
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("retry"), "ipfs://retry");
        _accept(_propose(projectId));
        assertEq(staking.availableStake(reviewer), 80e6);
        assertEq(staking.activeReviewCount(reviewer), 1);
        _solvent();
    }

    function testInvalidIndexAndUnacceptedAttemptIdsCannotMutateLedgers() public {
        vm.expectRevert(abi.encodeWithSelector(MilestoneEscrow.InvalidMilestoneId.selector, type(uint256).max));
        vm.prank(creator);
        coordinator.proposeReview(projectId, type(uint256).max, reviewer);
        bytes32 id = _acceptedReview();
        for (uint8 attempt = 2; attempt <= 3; attempt++) {
            bytes32 absent = coordinator.reviewIdFor(projectId, 0, attempt);
            vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidState.selector, absent, uint256(0)));
            coordinator.settleTimeout(absent);
        }
        vm.expectRevert(abi.encodeWithSelector(ReviewCoordinator.InvalidState.selector, bytes32(0), uint256(0)));
        coordinator.settleTimeout(bytes32(0));
        assertEq(coordinator.getProject(projectId).openReview, id);
        assertEq(coordinator.getProject(projectId).reserved, 10e6);
        assertEq(staking.lockedStake(reviewer), 100e6);
        assertEq(staking.slashCredit(creator), 0);
        _solvent();
    }
}
