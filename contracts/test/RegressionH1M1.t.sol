// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// V2 REGRESSION TESTS for G2-H1 and M1 (docs/KNOWN_LIMITATIONS.md sections 1 and 9,
// docs/V2_SPEC.vi.md section 2). Until v2 these four tests lived in KnownIssues.t.sol and asserted
// the buggy v1 behaviour; they are inverted here to assert the fix. The v1 behaviour can still be
// reproduced from tag v1-sepolia-final. Each inverted test names the v1 test it replaces.

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

/// @dev Test-only Coordinator stand-in. `registry()` must equal the deployer of the escrow.
/// isEnrolledEscrow is deliberately NOT view so mode 1/2 can try to write or re-enter: under the
/// escrow's STATICCALL those attempts must fail and the escrow must fail closed.
contract ProbeCoordinator {
    address public immutable registry;
    address public immutable token;
    uint256 public REVIEW_PERIOD;
    uint256 public RETRY_PERIOD;
    bool public enrolled;
    uint256 public mode; // 0 honest read, 1 tries SSTORE, 2 tries to re-enter escrow.contribute
    uint256 public writes;
    address public target;

    constructor(address registry_, address token_, uint256 review, uint256 retry) {
        registry = registry_;
        token = token_;
        REVIEW_PERIOD = review;
        RETRY_PERIOD = retry;
    }

    function set(bool enrolled_, uint256 mode_, address target_) external {
        enrolled = enrolled_;
        mode = mode_;
        target = target_;
    }

    function isEnrolledEscrow(address) external returns (bool) {
        if (mode == 1) ++writes;
        if (mode == 2) {
            (bool ok,) = target.call(abi.encodeCall(MilestoneEscrow.contribute, (1)));
            require(ok, "reenter failed");
        }
        return enrolled;
    }
}

/// @dev Exposes REVIEW_PERIOD but not RETRY_PERIOD (inner try/catch branch of _termsMatch).
contract ReviewOnlyCoordinator {
    address public immutable registry;
    address public immutable token;
    uint256 public constant REVIEW_PERIOD = 48 hours;

    constructor(address registry_, address token_) {
        registry = registry_;
        token = token_;
    }
}

contract RegressionH1Test is TestBase {
    MockUSDC token;
    ProjectRegistry registry;
    ReviewCoordinator coordinator;
    address constant CREATOR = address(0xC0FFEE);
    address constant ALICE = address(0xA11CE);
    address constant BOB = address(0xB0B);
    address constant STRANGER = address(0xBAD);
    uint64 constant WINDOW = 7 days; // independent copy of ACTIVATION_WINDOW

    function setUp() public {
        vm.warp(1000);
        token = new MockUSDC(1_000_000e6);
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        token.transfer(ALICE, 1_000e6);
        token.transfer(BOB, 1_000e6);
        token.transfer(CREATOR, 1_000e6);
    }

    function _input(string memory slug, uint64 reviewPeriod, uint64 retryPeriod)
        internal
        view
        returns (ProjectRegistry.ProjectInput memory)
    {
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("c"));
        return ProjectRegistry.ProjectInput(
            slug,
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            reviewPeriod,
            retryPeriod,
            m
        );
    }

    function _create(string memory slug) internal returns (bytes32 id, MilestoneEscrow e) {
        vm.prank(CREATOR);
        address a;
        (id, a) = registry.createProject(_input(slug, 48 hours, 48 hours));
        e = MilestoneEscrow(a);
        assertEq(e.enrollmentRegistry(), address(registry));
    }

    function _enroll(bytes32 id) internal {
        vm.startPrank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);
        coordinator.registerProject(id);
        vm.stopPrank();
    }

    function _contribute(MilestoneEscrow e, address who, uint256 amount) internal {
        vm.startPrank(who);
        token.approve(address(e), amount);
        e.contribute(amount);
        vm.stopPrank();
    }

    function _funded(string memory slug) internal returns (bytes32 id, MilestoneEscrow e) {
        (id, e) = _create(slug);
        _enroll(id);
        _contribute(e, ALICE, 100e6);
    }

    // ---------------------------------------------------------------- inverted v1 known issues

    /// Replaces test_KnownIssue_H1_FundedUnenrolledLocksFunds (case A): funds cannot enter an
    /// escrow before enrollment, so a funded-but-unenrolled escrow cannot exist.
    function test_Regression_H1_ContributeBeforeEnrollmentReverts() public {
        (bytes32 id, MilestoneEscrow e) = _create("never-enrolls");
        vm.startPrank(ALICE);
        token.approve(address(e), 100e6);
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(100e6);
        vm.stopPrank();
        assertEq(token.balanceOf(address(e)), 0);
        assertEq(e.totalContributed(), 0);
        assertEq(token.balanceOf(ALICE), 1_000e6);
        // The same contribution succeeds once the creator enrolls.
        _enroll(id);
        _contribute(e, ALICE, 100e6);
        assertEq(e.totalContributed(), 100e6);
    }

    /// Replaces test_KnownIssue_H1_UnsupportedTermsLockFundsForever (case B): an escrow with terms
    /// the Coordinator refuses cannot be created, for review and for retry period mismatches.
    function test_Regression_H1_UnsupportedTermsRejectedAtCreation() public {
        uint256 countBefore = registry.projectCount();
        ProjectRegistry.ProjectInput memory badReview = _input("bad-review", 72 hours, 48 hours);
        vm.prank(CREATOR);
        vm.expectRevert(MilestoneEscrow.UnsupportedCoordinatorTerms.selector);
        registry.createProject(badReview);
        ProjectRegistry.ProjectInput memory badRetry = _input("bad-retry", 48 hours, 72 hours);
        vm.prank(CREATOR);
        vm.expectRevert(MilestoneEscrow.UnsupportedCoordinatorTerms.selector);
        registry.createProject(badRetry);
        assertEq(registry.projectCount(), countBefore);
    }

    /// Replaces test_KnownIssue_H1_CaseA_OnlyCreatorEnrollmentReleasesFunds: once funded, anyone
    /// can move the escrow out of Funding: activation until activationDeadline, refund after it.
    function test_Regression_H1_FundedNotActivatedRefundableAfterActivationDeadline() public {
        (bytes32 id, MilestoneEscrow e) = _funded("never-activates");
        uint64 ad = e.activationDeadline();
        assertEq(ad, e.fundingDeadline() + WINDOW);

        vm.warp(ad);
        vm.prank(STRANGER);
        vm.expectRevert(MilestoneEscrow.ActivationWindowOpen.selector);
        e.triggerFundingRefund();

        vm.warp(uint256(ad) + 1);
        vm.prank(STRANGER);
        vm.expectRevert(MilestoneEscrow.ActivationWindowClosed.selector);
        e.activateProject();

        vm.expectEmit(true, true, true, true, address(e));
        emit MilestoneEscrow.ProjectMadeRefundable(MilestoneEscrow.RefundReason.ActivationDeadlineMissed, 100e6);
        vm.prank(STRANGER);
        e.triggerFundingRefund();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));

        uint256 before = token.balanceOf(ALICE);
        vm.prank(ALICE);
        e.claimRefund();
        assertEq(token.balanceOf(ALICE) - before, 100e6);
        assertEq(token.balanceOf(address(e)), 0);

        // Creator's review budget (2 * 1 milestone * 10 mUSDC) is recoverable once Refundable.
        coordinator.closeProjectBudget(id);
        uint256 cBefore = token.balanceOf(CREATOR);
        vm.prank(CREATOR);
        coordinator.claimProjectRefund(id);
        assertEq(token.balanceOf(CREATOR) - cBefore, 20e6);
    }

    // ---------------------------------------------------------------- activation window boundaries

    function test_Boundary_ActivateAtActivationDeadlineSucceeds() public {
        (, MilestoneEscrow e) = _funded("activate-at-ad");
        vm.warp(e.activationDeadline());
        vm.prank(STRANGER);
        e.activateProject();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Active));
        // Milestone 0 deadline is strictly after activationDeadline, so it is still submittable.
        assertTrue(e.getMilestone(0).submissionDeadline > block.timestamp);
        vm.prank(CREATOR);
        e.submitEvidence(0, keccak256("ev"), "ipfs://ev");
    }

    function test_Boundary_ActivateAtActivationDeadlinePlusOneReverts() public {
        (, MilestoneEscrow e) = _funded("activate-after-ad");
        vm.warp(uint256(e.activationDeadline()) + 1);
        vm.expectRevert(MilestoneEscrow.ActivationWindowClosed.selector);
        e.activateProject();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Funding));
    }

    function test_Boundary_FundedRefundAtActivationDeadlineReverts() public {
        (, MilestoneEscrow e) = _funded("refund-at-ad");
        vm.warp(e.activationDeadline());
        vm.expectRevert(MilestoneEscrow.ActivationWindowOpen.selector);
        e.triggerFundingRefund();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Funding));
    }

    function test_Boundary_FundedRefundAtActivationDeadlinePlusOneSucceeds() public {
        (, MilestoneEscrow e) = _funded("refund-after-ad");
        vm.warp(uint256(e.activationDeadline()) + 1);
        vm.expectEmit(true, true, true, true, address(e));
        emit MilestoneEscrow.ProjectMadeRefundable(MilestoneEscrow.RefundReason.ActivationDeadlineMissed, 100e6);
        e.triggerFundingRefund();
        assertEq(e.refundPool(), 100e6);
    }

    /// Activation does not wait for fundingDeadline (relied on by the real-time Sepolia demo).
    function test_Boundary_ActivateImmediatelyWhenFundedBeforeFundingDeadline() public {
        (, MilestoneEscrow e) = _funded("activate-early");
        assertTrue(block.timestamp < e.fundingDeadline());
        e.activateProject();
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Active));
    }

    /// Funded refund at exactly fundingDeadline keeps the v1 DeadlineNotReached ordering.
    function test_Boundary_FundedRefundAtFundingDeadlineIsDeadlineNotReached() public {
        (, MilestoneEscrow e) = _funded("refund-at-fd");
        vm.warp(e.fundingDeadline());
        vm.expectRevert(MilestoneEscrow.DeadlineNotReached.selector);
        e.triggerFundingRefund();
        vm.warp(uint256(e.fundingDeadline()) + 1);
        vm.expectRevert(MilestoneEscrow.ActivationWindowOpen.selector);
        e.triggerFundingRefund();
    }

    /// Underfunded path is unchanged: FundingFailed one second after fundingDeadline.
    function test_Regression_H1_UnderfundedRefundUnchanged() public {
        (bytes32 id, MilestoneEscrow e) = _create("underfunded");
        _enroll(id);
        _contribute(e, ALICE, 40e6);
        vm.warp(e.fundingDeadline());
        vm.expectRevert(MilestoneEscrow.DeadlineNotReached.selector);
        e.triggerFundingRefund();
        vm.warp(uint256(e.fundingDeadline()) + 1);
        vm.expectEmit(true, true, true, true, address(e));
        emit MilestoneEscrow.ProjectMadeRefundable(MilestoneEscrow.RefundReason.FundingFailed, 40e6);
        e.triggerFundingRefund();
    }

    // ---------------------------------------------------------------- milestone 0 vs activationDeadline

    function test_Boundary_FirstDeadlineAtActivationDeadlineRejected() public {
        ProjectRegistry.ProjectInput memory input = _input("d0-at-ad", 48 hours, 48 hours);
        input.milestones[0].submissionDeadline = input.fundingDeadline + WINDOW;
        vm.prank(CREATOR);
        vm.expectRevert(abi.encodeWithSelector(MilestoneEscrow.InvalidMilestoneConfiguration.selector, uint256(0)));
        registry.createProject(input);
    }

    /// One second after activationDeadline used to be enough; since V2-B1.7 the minimum is one full day
    /// (MILESTONE_BUFFER). One second after it, and one second below the new minimum, are both rejected.
    function test_Boundary_FirstDeadlineOneDayAfterActivationDeadlineAccepted() public {
        ProjectRegistry.ProjectInput memory input = _input("d0-after-ad", 48 hours, 48 hours);
        uint64 minimum = input.fundingDeadline + WINDOW + 1 days;
        uint64[2] memory tooEarly = [input.fundingDeadline + WINDOW + 1, minimum - 1];
        for (uint256 i; i < 2; ++i) {
            input.milestones[0].submissionDeadline = tooEarly[i];
            vm.prank(CREATOR);
            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.DeadlineSpacingTooShort.selector, uint256(0), uint256(minimum), uint256(tooEarly[i])
                )
            );
            registry.createProject(input);
        }
        input.milestones[0].submissionDeadline = minimum;
        vm.prank(CREATOR);
        (, address a) = registry.createProject(input);
        assertEq(MilestoneEscrow(a).getMilestone(0).submissionDeadline, minimum);
    }

    // ---------------------------------------------------------------- overflow of fundingDeadline + window

    function test_Boundary_ActivationDeadlineOverflowIsTypedError() public {
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, type(uint64).max, keccak256("c"));
        // One second past the representable window: typed InvalidFundingConfiguration, no Panic.
        uint64 fdOver = type(uint64).max - WINDOW + 1;
        try new MilestoneEscrow(IERC20(address(token)), CREATOR, STRANGER, 100e6, fdOver, 1, 1, m) {
            assertTrue(false);
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(MilestoneEscrow.InvalidFundingConfiguration.selector));
        }
        // Exactly representable: the window check passes and, since V2-B1.7, the 90-day funding cap refuses it.
        uint64 fdMax = type(uint64).max - WINDOW;
        try new MilestoneEscrow(IERC20(address(token)), CREATOR, STRANGER, 100e6, fdMax, 1, 1, m) {
            assertTrue(false);
        } catch (bytes memory reason) {
            assertRevertReason(
                reason,
                abi.encodeWithSelector(
                    MilestoneEscrow.FundingDurationTooLong.selector, block.timestamp + 90 days, uint256(fdMax)
                )
            );
        }
        // Same value close enough to be under the cap: milestone 0 (<= uint64 max == ad) fails.
        vm.warp(uint256(fdMax) - 1 days);
        try new MilestoneEscrow(IERC20(address(token)), CREATOR, STRANGER, 100e6, fdMax, 1, 1, m) {
            assertTrue(false);
        } catch (bytes memory reason) {
            assertRevertReason(
                reason, abi.encodeWithSelector(MilestoneEscrow.InvalidMilestoneConfiguration.selector, uint256(0))
            );
        }
    }

    // ---------------------------------------------------------------- enrollment check is a STATICCALL

    function _probeEscrow(ProbeCoordinator probe) internal returns (MilestoneEscrow e) {
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("c"));
        e = new MilestoneEscrow(
            IERC20(address(token)),
            CREATOR,
            address(probe),
            100e6,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            m
        );
        assertEq(e.enrollmentRegistry(), address(this));
    }

    function test_Staticcall_CoordinatorCannotWriteDuringEnrollmentCheck() public {
        ProbeCoordinator probe = new ProbeCoordinator(address(this), address(token), 48 hours, 48 hours);
        MilestoneEscrow e = _probeEscrow(probe);
        probe.set(true, 1, address(e));
        vm.startPrank(ALICE);
        token.approve(address(e), 100e6);
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(100e6);
        vm.stopPrank();
        assertEq(probe.writes(), 0);
        assertEq(token.balanceOf(address(e)), 0);
        // Control: the same Coordinator answering without writing is accepted.
        probe.set(true, 0, address(e));
        _contribute(e, ALICE, 100e6);
        assertEq(e.totalContributed(), 100e6);
    }

    function test_Staticcall_CoordinatorCannotReenterContribute() public {
        ProbeCoordinator probe = new ProbeCoordinator(address(this), address(token), 48 hours, 48 hours);
        MilestoneEscrow e = _probeEscrow(probe);
        probe.set(true, 2, address(e));
        vm.startPrank(ALICE);
        token.approve(address(e), 100e6);
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(100e6);
        vm.stopPrank();
        assertEq(e.totalContributed(), 0);
        assertEq(token.balanceOf(address(e)), 0);
    }

    /// Defense in depth: if the Coordinator withdraws its acknowledgement after funding, activation
    /// fails closed and the activationDeadline exit still returns every contribution.
    function test_Regression_H1_CoordinatorFlipAfterFundingStillHasExit() public {
        ProbeCoordinator probe = new ProbeCoordinator(address(this), address(token), 48 hours, 48 hours);
        MilestoneEscrow e = _probeEscrow(probe);
        probe.set(true, 0, address(e));
        _contribute(e, ALICE, 60e6);
        _contribute(e, BOB, 40e6);
        probe.set(false, 0, address(e));
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.activateProject();
        vm.warp(uint256(e.activationDeadline()) + 1);
        e.triggerFundingRefund();
        vm.prank(ALICE);
        e.claimRefund();
        vm.prank(BOB);
        e.claimRefund();
        assertEq(token.balanceOf(ALICE), 1_000e6);
        assertEq(token.balanceOf(BOB), 1_000e6);
        assertEq(token.balanceOf(address(e)), 0);
    }

    function test_Terms_CoordinatorWithoutRetryPeriodRejected() public {
        ReviewOnlyCoordinator c = new ReviewOnlyCoordinator(address(this), address(token));
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("c"));
        try new MilestoneEscrow(
            IERC20(address(token)), CREATOR, address(c), 100e6, uint64(block.timestamp + 1 days), 48 hours, 48 hours, m
        ) {
            assertTrue(false);
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(MilestoneEscrow.UnsupportedCoordinatorTerms.selector));
        }
    }

    /// Legacy reviewers (no Coordinator API) keep v1 funding semantics but get the same exit.
    function test_Legacy_EoaReviewerNoEnrollmentButBoundedActivation() public {
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("c"));
        MilestoneEscrow e = new MilestoneEscrow(
            IERC20(address(token)), CREATOR, STRANGER, 100e6, uint64(block.timestamp + 1 days), 72 hours, 1, m
        );
        assertEq(e.enrollmentRegistry(), address(0));
        _contribute(e, ALICE, 100e6);
        vm.warp(uint256(e.activationDeadline()) + 1);
        vm.expectRevert(MilestoneEscrow.ActivationWindowClosed.selector);
        e.activateProject();
        e.triggerFundingRefund();
        vm.prank(ALICE);
        e.claimRefund();
        assertEq(token.balanceOf(ALICE), 1_000e6);
    }

    /// The new enum value is appended: existing values keep their encoding for indexers.
    function test_RefundReasonEncodingStable() public pure {
        assertEq(uint256(MilestoneEscrow.RefundReason.FundingFailed), 0);
        assertEq(uint256(MilestoneEscrow.RefundReason.CreatorMissedDeadline), 1);
        assertEq(uint256(MilestoneEscrow.RefundReason.ReviewerRejectedTwice), 2);
        assertEq(uint256(MilestoneEscrow.RefundReason.ReviewerTimedOutTwice), 3);
        assertEq(uint256(MilestoneEscrow.RefundReason.CreatorMissedRetry), 4);
        assertEq(uint256(MilestoneEscrow.RefundReason.ActivationDeadlineMissed), 5);
    }
}

contract RegressionM1Test is TestBase {
    uint256 constant GOAL = 1_000e6;
    uint64 constant R = 48 hours; // ReviewCoordinator.REVIEW_PERIOD
    uint64 constant Y = 48 hours; // ReviewCoordinator.RETRY_PERIOD
    address constant CREATOR = address(0xC0FFEE);
    address constant REVIEWER = address(0xBEEF);

    function _two(uint64 d0, uint64 d1) internal pure returns (MilestoneEscrow.MilestoneInput[] memory m) {
        m = new MilestoneEscrow.MilestoneInput[](2);
        m[0] = MilestoneEscrow.MilestoneInput(400e6, d0, keccak256("c0"));
        m[1] = MilestoneEscrow.MilestoneInput(600e6, d1, keccak256("c1"));
    }

    /// Replaces test_KnownIssue_M1_TightDeadlinesForceRefundWithoutCreatorFault: the v1 schedule
    /// (D1 = D0 + 1h) is rejected at construction, so the stranger timeout cannot happen.
    function test_Regression_M1_TightDeadlinesRejectedAtConstruction() public {
        MockUSDC token = new MockUSDC(GOAL);
        uint64 fd = uint64(block.timestamp + 1 days);
        uint64 d0 = uint64(block.timestamp + 10 days);
        uint64 d1 = d0 + 1 hours;
        vm.expectRevert(
            abi.encodeWithSelector(
                MilestoneEscrow.DeadlineSpacingTooShort.selector,
                uint256(1),
                uint256(d0) + 2 * R + Y + 1 days,
                uint256(d1)
            )
        );
        new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, R, Y, _two(d0, d1));
    }

    /// Exact boundary with the Coordinator's 48h/48h terms: 7 days (144h + 1 day buffer) accepted, one second
    /// less rejected.
    function test_Boundary_M1_ExactMinimumAcceptedAndOneBelowRejected() public {
        MockUSDC token = new MockUSDC(GOAL);
        uint64 fd = uint64(block.timestamp + 1 days);
        uint64 d0 = uint64(block.timestamp + 10 days);
        uint64 minimum = d0 + 7 days;
        MilestoneEscrow ok =
            new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, R, Y, _two(d0, minimum));
        assertEq(ok.getMilestone(1).submissionDeadline, minimum);
        try new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, R, Y, _two(d0, minimum - 1)) {
            assertTrue(false);
        } catch (bytes memory reason) {
            assertRevertReason(
                reason,
                abi.encodeWithSelector(
                    MilestoneEscrow.DeadlineSpacingTooShort.selector, uint256(1), uint256(minimum), uint256(minimum - 1)
                )
            );
        }
    }
}
