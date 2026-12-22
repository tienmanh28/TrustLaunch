// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// Duration caps, milestone buffer and money-exit bound of v2 (docs/V2_SPEC.vi.md section 2), plus the
// regression tests for findings F1-F4, F6 and F7 of the independent review of 2026-12-23.
// Every expected number is an independent copy: the contract's constants are never read to compute it.

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

interface CreateAddressVm {
    function computeCreateAddress(address deployer, uint256 nonce) external pure returns (address);
    function getNonce(address account) external view returns (uint64);
}

/// @dev Looks like a Coordinator bound to `registry_`, but registry() returns 64 bytes instead of 32.
contract OversizedRegistryReviewer {
    address internal immutable boundRegistry;
    address public immutable token;
    uint256 public constant REVIEW_PERIOD = 48 hours;
    uint256 public constant RETRY_PERIOD = 48 hours;

    constructor(address registry_, address token_) {
        boundRegistry = registry_;
        token = token_;
    }

    function registry() external view returns (address, uint256) {
        return (boundRegistry, 0);
    }
}

/// @dev Contract reviewer without the Coordinator API: legacy path, like an EOA.
contract PlainContractReviewer {}

/// @dev Token that is itself a contributor and calls claimRefund while paying out another contributor.
contract ReentrantRefundToken {
    mapping(address => uint256) public balanceOf;
    MilestoneEscrow public escrow;
    bool public attempted;
    bool public reentrySucceeded;
    bytes4 public reentryError;

    constructor(address holder, uint256 amount) {
        balanceOf[holder] = amount;
        balanceOf[address(this)] = amount;
    }

    function setEscrow(MilestoneEscrow escrow_) external {
        escrow = escrow_;
    }

    function contributeAsSelf(uint256 amount) external {
        escrow.contribute(amount);
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (!attempted) {
            attempted = true;
            (bool ok, bytes memory reason) = address(escrow).call(abi.encodeCall(MilestoneEscrow.claimRefund, ()));
            reentrySucceeded = ok;
            if (!ok) reentryError = bytes4(reason);
        }
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract V2DurationBoundsTest is TestBase {
    CreateAddressVm internal constant cvm = CreateAddressVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    uint64 internal constant WINDOW = 7 days;
    uint64 internal constant FUNDING_CAP = 90 days;
    uint64 internal constant PROJECT_CAP = 730 days;
    uint64 internal constant REVIEW_CAP = 30 days;
    uint64 internal constant RETRY_CAP = 30 days;
    uint64 internal constant BUFFER = 1 days;

    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant EOA = address(0xE0A);
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant ANYONE = address(0xBAD);
    uint256 internal constant UNIT = 100e6;

    MockUSDC internal token;
    ProjectRegistry internal registry;
    ReviewCoordinator internal coordinator;
    uint64 internal t0;

    function setUp() public {
        vm.warp(1_800_000_000);
        t0 = 1_800_000_000;
        token = new MockUSDC(1_000_000e6);
        registry = new ProjectRegistry(token);
        token.transfer(ALICE, 1_000e6);
        token.transfer(CREATOR, 1_000e6);
    }

    // ------------------------------------------------------------------ helpers

    function _dl(uint64 d0) internal pure returns (uint64[] memory d) {
        d = new uint64[](1);
        d[0] = d0;
    }

    function _dl(uint64 d0, uint64 d1) internal pure returns (uint64[] memory d) {
        d = new uint64[](2);
        d[0] = d0;
        d[1] = d1;
    }

    function _dl(uint64 d0, uint64 d1, uint64 d2) internal pure returns (uint64[] memory d) {
        d = new uint64[](3);
        d[0] = d0;
        d[1] = d1;
        d[2] = d2;
    }

    function _inputs(uint64[] memory d) internal pure returns (MilestoneEscrow.MilestoneInput[] memory m) {
        m = new MilestoneEscrow.MilestoneInput[](d.length);
        for (uint256 i; i < d.length; ++i) {
            m[i] = MilestoneEscrow.MilestoneInput(UNIT, d[i], keccak256("criteria"));
        }
    }

    function deploy(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d)
        external
        returns (MilestoneEscrow)
    {
        return new MilestoneEscrow(IERC20(address(token)), CREATOR, reviewer, UNIT * d.length, fd, r, y, _inputs(d));
    }

    function _accepted(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d)
        internal
        returns (MilestoneEscrow)
    {
        return this.deploy(reviewer, fd, r, y, d);
    }

    function _rejected(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d, bytes memory expected)
        internal
    {
        try this.deploy(reviewer, fd, r, y, d) {
            revert("constructor accepted a forbidden schedule");
        } catch (bytes memory reason) {
            assertRevertReason(reason, expected);
        }
    }

    function _projectInput(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d)
        internal
        pure
        returns (ProjectRegistry.ProjectInput memory)
    {
        return ProjectRegistry.ProjectInput(
            "bounds", keccak256("meta"), "ipfs://meta", reviewer, UNIT * d.length, fd, r, y, _inputs(d)
        );
    }

    function _create(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d)
        internal
        returns (bytes32 id, MilestoneEscrow e)
    {
        address a;
        vm.prank(CREATOR);
        (id, a) = registry.createProject(_projectInput(reviewer, fd, r, y, d));
        e = MilestoneEscrow(a);
    }

    function _createRejected(address reviewer, uint64 fd, uint64 r, uint64 y, uint64[] memory d, bytes memory expected)
        internal
    {
        vm.prank(CREATOR);
        try registry.createProject(_projectInput(reviewer, fd, r, y, d)) {
            revert("registry accepted a forbidden schedule");
        } catch (bytes memory reason) {
            assertRevertReason(reason, expected);
        }
    }

    function _deployCoordinator() internal {
        coordinator = new ReviewCoordinator(registry);
        vm.prank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);
    }

    function _enroll(bytes32 id) internal {
        vm.prank(CREATOR);
        coordinator.registerProject(id);
    }

    function _enrollReason(bytes32 id) internal returns (bytes4) {
        vm.prank(CREATOR);
        try coordinator.registerProject(id) {
            revert("enrollment accepted");
        } catch (bytes memory reason) {
            return bytes4(reason);
        }
    }

    function _fund(MilestoneEscrow e) internal {
        uint256 goal = e.fundingGoal();
        vm.prank(ALICE);
        token.approve(address(e), goal);
        vm.prank(ALICE);
        e.contribute(goal);
    }

    function _submit(MilestoneEscrow e, uint256 id) internal {
        vm.prank(CREATOR);
        e.submitEvidence(id, keccak256("evidence"), "ipfs://evidence");
    }

    function _state(MilestoneEscrow e) internal view returns (uint256) {
        return uint256(e.projectState());
    }

    // ------------------------------------------------------------------ MAX_FUNDING_DURATION

    function test_Cap_FundingDuration_ExactAcceptedOneSecondOverRejected() public {
        uint64 fd = t0 + FUNDING_CAP;
        MilestoneEscrow e = _accepted(EOA, fd, 2 days, 2 days, _dl(fd + WINDOW + BUFFER));
        assertEq(e.fundingDeadline(), fd);
        _rejected(
            EOA,
            fd + 1,
            2 days,
            2 days,
            _dl(fd + 1 + WINDOW + BUFFER),
            abi.encodeWithSelector(MilestoneEscrow.FundingDurationTooLong.selector, uint256(fd), uint256(fd) + 1)
        );
    }

    // ------------------------------------------------------------------ MAX_PROJECT_DURATION

    function test_Cap_ProjectDuration_ExactAcceptedOneSecondOverRejected() public {
        uint64 last = t0 + PROJECT_CAP;
        uint64 fd = t0 + 1 days;
        assertEq(_accepted(EOA, fd, 2 days, 2 days, _dl(last)).getMilestone(0).submissionDeadline, last);
        _rejected(
            EOA,
            fd,
            2 days,
            2 days,
            _dl(last + 1),
            abi.encodeWithSelector(MilestoneEscrow.ProjectDurationTooLong.selector, uint256(last), uint256(last) + 1)
        );
        // Several milestones: the cap applies to the last one.
        assertEq(_accepted(EOA, fd, 2 days, 2 days, _dl(t0 + 20 days, last)).milestoneCount(), 2);
        _rejected(
            EOA,
            fd,
            2 days,
            2 days,
            _dl(t0 + 20 days, last + 1),
            abi.encodeWithSelector(MilestoneEscrow.ProjectDurationTooLong.selector, uint256(last), uint256(last) + 1)
        );
    }

    /// R2-3 (mutation R06): the cap also applies from three milestones on.
    function test_Cap_ProjectDuration_ThreeMilestones_OneSecondOverRejected() public {
        uint64 last = t0 + PROJECT_CAP;
        uint64 fd = t0 + 1 days;
        assertEq(_accepted(EOA, fd, 2 days, 2 days, _dl(t0 + 20 days, t0 + 40 days, last)).milestoneCount(), 3);
        _rejected(
            EOA,
            fd,
            2 days,
            2 days,
            _dl(t0 + 20 days, t0 + 40 days, last + 1),
            abi.encodeWithSelector(MilestoneEscrow.ProjectDurationTooLong.selector, uint256(last), uint256(last) + 1)
        );
    }

    // ------------------------------------------------------------------ MAX_REVIEW_PERIOD, MAX_RETRY_PERIOD

    function test_Cap_ReviewPeriod_ExactAcceptedOneSecondOverRejected() public {
        uint64 fd = t0 + 1 days;
        address plain = address(new PlainContractReviewer());
        bytes memory expected = abi.encodeWithSelector(
            MilestoneEscrow.ReviewPeriodTooLong.selector, uint256(REVIEW_CAP), uint256(REVIEW_CAP) + 1
        );
        assertEq(_accepted(EOA, fd, REVIEW_CAP, 2 days, _dl(t0 + 20 days)).reviewPeriod(), REVIEW_CAP);
        assertEq(_accepted(plain, fd, REVIEW_CAP, 2 days, _dl(t0 + 20 days)).reviewPeriod(), REVIEW_CAP);
        _rejected(EOA, fd, REVIEW_CAP + 1, 2 days, _dl(t0 + 20 days), expected);
        _rejected(plain, fd, REVIEW_CAP + 1, 2 days, _dl(t0 + 20 days), expected);
        // Same answer through the Registry with the real Coordinator.
        _deployCoordinator();
        _createRejected(address(coordinator), fd, REVIEW_CAP + 1, 48 hours, _dl(t0 + 20 days), expected);
    }

    function test_Cap_RetryPeriod_ExactAcceptedOneSecondOverRejected() public {
        uint64 fd = t0 + 1 days;
        address plain = address(new PlainContractReviewer());
        bytes memory expected = abi.encodeWithSelector(
            MilestoneEscrow.RetryPeriodTooLong.selector, uint256(RETRY_CAP), uint256(RETRY_CAP) + 1
        );
        assertEq(_accepted(EOA, fd, 2 days, RETRY_CAP, _dl(t0 + 20 days)).retryPeriod(), RETRY_CAP);
        assertEq(_accepted(plain, fd, 2 days, RETRY_CAP, _dl(t0 + 20 days)).retryPeriod(), RETRY_CAP);
        _rejected(EOA, fd, 2 days, RETRY_CAP + 1, _dl(t0 + 20 days), expected);
        _rejected(plain, fd, 2 days, RETRY_CAP + 1, _dl(t0 + 20 days), expected);
        _deployCoordinator();
        _createRejected(address(coordinator), fd, 48 hours, RETRY_CAP + 1, _dl(t0 + 20 days), expected);
    }

    // ------------------------------------------------------------------ MILESTONE_BUFFER

    /// F6: a creator activated at the last second of the window still has a full day to submit.
    function test_Buffer_FirstMilestone_ExactAcceptedOneSecondUnderRejected() public {
        uint64 fd = t0 + 1 days;
        uint64 minimum = fd + WINDOW + BUFFER;
        MilestoneEscrow e = _accepted(EOA, fd, 2 days, 2 days, _dl(minimum));
        _rejected(
            EOA,
            fd,
            2 days,
            2 days,
            _dl(minimum - 1),
            abi.encodeWithSelector(
                MilestoneEscrow.DeadlineSpacingTooShort.selector, uint256(0), uint256(minimum), uint256(minimum) - 1
            )
        );
        _fund(e);
        vm.warp(fd + WINDOW);
        e.activateProject();
        assertEq(e.getMilestone(0).submissionDeadline - block.timestamp, 1 days);
        vm.warp(block.timestamp + 1 days);
        _submit(e, 0);
    }

    function test_Buffer_LaterMilestone_ExactAcceptedOneSecondUnderRejected() public {
        uint64 fd = t0 + 1 days;
        uint64 d0 = t0 + 10 days;
        uint64[2] memory rs = [uint64(48 hours), REVIEW_CAP];
        uint64[2] memory ys = [uint64(48 hours), RETRY_CAP];
        for (uint256 k; k < 2; ++k) {
            uint64 minimum = d0 + 2 * rs[k] + ys[k] + BUFFER; // 7 days for 48h/48h, 91 days at the caps
            assertEq(_accepted(EOA, fd, rs[k], ys[k], _dl(d0, minimum)).milestoneCount(), 2);
            _rejected(
                EOA,
                fd,
                rs[k],
                ys[k],
                _dl(d0, minimum - 1),
                abi.encodeWithSelector(
                    MilestoneEscrow.DeadlineSpacingTooShort.selector, uint256(1), uint256(minimum), uint256(minimum) - 1
                )
            );
        }
    }

    /// R2-3 (mutation R09): the spacing rule applies to every later milestone, not only to the second one.
    function test_Buffer_ThirdMilestone_ExactAcceptedOneSecondUnderRejected() public {
        uint64 fd = t0 + 1 days;
        uint64 d0 = t0 + 10 days;
        uint64 d1 = d0 + 7 days; // 2 * 48h + 48h + 1 day
        uint64 minimum = d1 + 7 days;
        assertEq(_accepted(EOA, fd, 48 hours, 48 hours, _dl(d0, d1, minimum)).milestoneCount(), 3);
        _rejected(
            EOA,
            fd,
            48 hours,
            48 hours,
            _dl(d0, d1, minimum - 1),
            abi.encodeWithSelector(
                MilestoneEscrow.DeadlineSpacingTooShort.selector, uint256(2), uint256(minimum), uint256(minimum) - 1
            )
        );
    }

    // ------------------------------------------------------------------ F2: real slack

    /// @dev Milestone 0 at the exact minimum spacing on the latest path: submit at D0, silent reviewer, timeout
    /// `lateTimeout` seconds after the first permitted one, resubmit at the retry deadline, approve at the second
    /// review deadline, finalize `finalizeLag` seconds later. Returns D1.
    function _latestPath(uint256 lateTimeout, uint256 finalizeLag) internal returns (MilestoneEscrow e, uint256 d1) {
        uint64 d0 = t0 + 9 days;
        d1 = uint256(d0) + 7 days; // 2R + Y + 1 day with R = Y = 48h
        e = _accepted(EOA, t0 + 1 days, 48 hours, 48 hours, _dl(d0, uint64(d1)));
        _fund(e);
        e.activateProject();
        vm.warp(d0);
        _submit(e, 0);
        vm.warp(uint256(e.getMilestone(0).reviewDeadline) + 1 + lateTimeout);
        e.processMilestoneTimeout(0);
        vm.warp(e.getMilestone(0).retryDeadline);
        _submit(e, 0);
        vm.warp(e.getMilestone(0).reviewDeadline);
        vm.prank(EOA);
        e.approveMilestone(0);
        vm.warp(block.timestamp + finalizeLag);
        e.finalizeMilestone(0);
        assertEq(e.currentMilestoneId(), 1);
    }

    function _assertMilestoneOneAlive(MilestoneEscrow e) internal {
        vm.prank(ANYONE);
        try e.processMilestoneTimeout(1) {
            revert("stranger timed out a milestone that just started");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(MilestoneEscrow.DeadlineNotReached.selector));
        }
        _submit(e, 1);
        assertEq(uint256(e.getMilestone(1).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
    }

    /// Every call on time: milestone 1 starts with 1 day - 1 second left (it was 0 seconds with the old "+ 1").
    function test_F2_SlackOnLatestPath_IsOneDayMinusOneSecond() public {
        (MilestoneEscrow e, uint256 d1) = _latestPath(0, 0);
        assertEq(d1 - block.timestamp, 1 days - 1);
        _assertMilestoneOneAlive(e);
    }

    /// The review's F2a: finalize one block after the approval.
    function test_F2_FinalizeOneBlockLate_MilestoneOneAlive() public {
        (MilestoneEscrow e, uint256 d1) = _latestPath(0, 12);
        assertEq(d1 - block.timestamp, 1 days - 13);
        _assertMilestoneOneAlive(e);
    }

    /// The review's F2b: first timeout processed one hour late.
    function test_F2_TimeoutOneHourLate_MilestoneOneAlive() public {
        (MilestoneEscrow e, uint256 d1) = _latestPath(1 hours, 0);
        assertEq(d1 - block.timestamp, 23 hours - 1);
        _assertMilestoneOneAlive(e);
    }

    /// Lateness of the timeout and of finalize add up; together they may use the whole slack, no more.
    function test_F2_TotalLatenessUpToSlack_MilestoneOneAlive() public {
        (MilestoneEscrow e, uint256 d1) = _latestPath(12 hours, 12 hours - 1);
        assertEq(block.timestamp, d1);
        _assertMilestoneOneAlive(e);
    }

    /// Known residual limit: one second beyond the slack kills milestone 1, as F2 described.
    function test_F2_Residual_TotalLatenessBeyondSlack_MilestoneOneDead() public {
        (MilestoneEscrow e, uint256 d1) = _latestPath(12 hours, 12 hours);
        assertEq(block.timestamp, d1 + 1);
        e.processMilestoneTimeout(1);
        assertEq(_state(e), uint256(MilestoneEscrow.ProjectState.Refundable));
    }

    // ------------------------------------------------------------------ F3, F4, F1a

    /// F3 with the real Coordinator: deadlines near uint64 max can no longer be created.
    function test_F3_CanonicalFarDeadlinesRejected() public {
        _deployCoordinator();
        uint64 far = type(uint64).max - 8 days;
        _createRejected(
            address(coordinator),
            far,
            48 hours,
            48 hours,
            _dl(far + WINDOW + 1),
            abi.encodeWithSelector(
                MilestoneEscrow.FundingDurationTooLong.selector, uint256(t0) + FUNDING_CAP, uint256(far)
            )
        );
        _createRejected(
            address(coordinator),
            t0 + 1 days,
            48 hours,
            48 hours,
            _dl(type(uint64).max),
            abi.encodeWithSelector(
                MilestoneEscrow.ProjectDurationTooLong.selector, uint256(t0) + PROJECT_CAP, uint256(type(uint64).max)
            )
        );
    }

    /// F4 (EOA reviewer) and F1a (reviewer = predicted address of a Coordinator not deployed yet).
    function test_F4_F1a_HugeOrWrappingPeriodsRejected() public {
        address predicted = cvm.computeCreateAddress(address(this), cvm.getNonce(address(this)));
        assertEq(predicted.code.length, 0);
        address[2] memory reviewers = [EOA, predicted];
        uint64[2] memory periods = [uint64(1) << 62, type(uint64).max];
        for (uint256 i; i < 2; ++i) {
            for (uint256 k; k < 2; ++k) {
                _createRejected(
                    reviewers[i],
                    t0 + 1 days,
                    periods[k],
                    48 hours,
                    _dl(t0 + 9 days),
                    abi.encodeWithSelector(
                        MilestoneEscrow.ReviewPeriodTooLong.selector, uint256(REVIEW_CAP), uint256(periods[k])
                    )
                );
                _createRejected(
                    reviewers[i],
                    t0 + 1 days,
                    48 hours,
                    periods[k],
                    _dl(t0 + 9 days),
                    abi.encodeWithSelector(
                        MilestoneEscrow.RetryPeriodTooLong.selector, uint256(RETRY_CAP), uint256(periods[k])
                    )
                );
            }
        }
    }

    // ------------------------------------------------------------------ money-exit bound, exact

    /// @dev Last milestone at the project cap; creator and reviewer use every second they have, permissionless
    /// calls happen in the first permitted second.
    function _slowestExit(uint64 r, uint64 y) internal returns (uint256) {
        MilestoneEscrow e = _accepted(EOA, t0 + 1 days, r, y, _dl(t0 + PROJECT_CAP));
        _fund(e);
        e.activateProject();
        vm.warp(t0 + PROJECT_CAP);
        _submit(e, 0);
        vm.warp(uint256(e.getMilestone(0).reviewDeadline) + 1);
        e.processMilestoneTimeout(0);
        vm.warp(e.getMilestone(0).retryDeadline);
        _submit(e, 0);
        vm.warp(uint256(e.getMilestone(0).reviewDeadline) + 1);
        e.processMilestoneTimeout(0);
        uint256 before = token.balanceOf(ALICE);
        vm.prank(ALICE);
        e.claimRefund();
        assertEq(token.balanceOf(ALICE) - before, UNIT);
        return block.timestamp;
    }

    /// The bound T0 + 730d + 2R + Y + 2s is reached exactly: T0 + 820d + 2s at the caps.
    function test_ExitBound_ReachedExactlyAtTheCaps() public {
        assertEq(_slowestExit(REVIEW_CAP, RETRY_CAP), uint256(t0) + 820 days + 2);
    }

    /// With the Coordinator's 48h/48h terms: T0 + 736d + 2s.
    function test_ExitBound_ReachedExactlyWithCoordinatorTerms() public {
        assertEq(_slowestExit(48 hours, 48 hours), uint256(t0) + 736 days + 2);
    }

    // ------------------------------------------------------------------ F7 and other surviving mutations

    /// F7 / N19: a project that failed funding (milestone 0 still Pending) cannot be enrolled.
    function test_F7_RefundableProjectCannotEnroll() public {
        _deployCoordinator();
        (bytes32 id, MilestoneEscrow e) =
            _create(address(coordinator), t0 + 1 days, 48 hours, 48 hours, _dl(t0 + 9 days));
        vm.warp(uint256(t0) + 1 days + 1);
        e.triggerFundingRefund();
        assertEq(_state(e), uint256(MilestoneEscrow.ProjectState.Refundable));
        assertEq(uint256(e.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Pending));
        assertTrue(_enrollReason(id) == ReviewCoordinator.EnrollmentTooLate.selector);
    }

    /// F7 / N13: a project created before the Coordinator has code skips the constructor's terms check; the
    /// Coordinator's own check is then the only one left. Control: with 48h/48h the terms check passes.
    function test_F7_CoordinatorRefusesTermsOfProjectCreatedBeforeIt() public {
        address predicted = cvm.computeCreateAddress(address(this), cvm.getNonce(address(this)));
        (bytes32 id, MilestoneEscrow e) = _create(predicted, t0 + 1 days, 1 hours, 48 hours, _dl(t0 + 9 days));
        assertEq(e.enrollmentRegistry(), address(0));
        _deployCoordinator();
        assertEq(address(coordinator), predicted);
        assertTrue(_enrollReason(id) == ReviewCoordinator.UnsupportedProjectTerms.selector);
    }

    /// N11: a reviewer whose registry() answer is not exactly one word is refused.
    function test_N11_OversizedRegistryAnswerRejected() public {
        address reviewer = address(new OversizedRegistryReviewer(address(this), address(token)));
        _rejected(
            reviewer,
            t0 + 1 days,
            48 hours,
            48 hours,
            _dl(t0 + 9 days),
            abi.encodeWithSelector(MilestoneEscrow.InvalidCoordinatorBinding.selector)
        );
    }

    /// N14: while one contributor is being paid, another contributor's claimRefund is refused by the guard.
    function test_N14_ClaimRefundIsGuardedAcrossContributors() public {
        ReentrantRefundToken hook = new ReentrantRefundToken(ALICE, UNIT);
        MilestoneEscrow e = new MilestoneEscrow(
            IERC20(address(hook)),
            CREATOR,
            EOA,
            2 * UNIT,
            t0 + 1 days,
            2 days,
            2 days,
            _inputs(_dl(t0 + 9 days, t0 + 20 days))
        );
        hook.setEscrow(e);
        vm.prank(ALICE);
        e.contribute(UNIT);
        hook.contributeAsSelf(UNIT / 2);
        vm.warp(uint256(t0) + 1 days + 1);
        e.triggerFundingRefund();

        vm.prank(ALICE);
        e.claimRefund();
        assertTrue(hook.attempted() && !hook.reentrySucceeded());
        assertTrue(hook.reentryError() != bytes4(0));
        assertEq(hook.balanceOf(ALICE), UNIT);
        // Control: the same claim succeeds outside the first one.
        vm.prank(address(hook));
        e.claimRefund();
        assertEq(hook.balanceOf(address(e)), 0);
    }
}
