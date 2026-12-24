// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../../src/interfaces/IERC20.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../src/ReviewCoordinator.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";

/// @dev Cheatcodes used by these symbolic tests (all supported by halmos and forge).
interface HalmosVm {
    function warp(uint256 newTimestamp) external;
    function prank(address sender) external;
    function assume(bool condition) external;
}

/// @notice Halmos symbolic proofs for the v2 MilestoneEscrow time windows (V2_SPEC I4 and I5 constructor part).
/// Functions prefixed check_ are ignored by forge test. Run with halmos 0.3.3 and forge 1.8.4 on PATH; forge's
/// dynamic test linking turns `new` into the deployCode cheatcode, which halmos does not support, so build
/// into a separate, gitignored directory:
///   FOUNDRY_DYNAMIC_TEST_LINKING=false FOUNDRY_OUT=cache/halmos-out FOUNDRY_CACHE_PATH=cache/halmos-cache \
///   halmos --contract MilestoneEscrowWindowsHalmos --forge-build-out cache/halmos-out --loop 4 --solver z3
/// Use z3, not the default yices: Yices 2.6.4 sometimes answers sat with a model that violates the query itself,
/// which shows up as a random counterexample whose values satisfy every asserted property.
contract MilestoneEscrowWindowsHalmos {
    HalmosVm internal constant vm = HalmosVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    // Independent copies of the MilestoneEscrow constants.
    uint64 internal constant ACTIVATION_WINDOW = 7 days;
    uint256 internal constant MAX_FUNDING_DURATION = 90 days;
    uint256 internal constant MAX_PROJECT_DURATION = 730 days;
    uint256 internal constant MAX_REVIEW_PERIOD = 30 days;
    uint256 internal constant MAX_RETRY_PERIOD = 30 days;
    uint64 internal constant MILESTONE_BUFFER = 1 days;
    uint256 internal constant GOAL = 30e6;

    address internal constant CREATOR = address(0xC1);
    address internal constant CONTRIBUTOR = address(0xA1);
    address internal constant REVIEWER_EOA = address(0xB1);

    MockUSDC internal token;
    ProjectRegistry internal registry;
    ReviewCoordinator internal coordinator;
    MilestoneEscrow internal realA;
    MilestoneEscrow internal realB;
    uint64 internal realFd;

    /// @dev Concrete setUp: two identical, funded and enrolled escrows created through the REAL
    /// Registry and Coordinator, so the symbolic time property covers the enrollment-bound path.
    function setUp() public {
        token = new MockUSDC(1_000_000e6);
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        token.transfer(CREATOR, 1_000e6);
        token.transfer(CONTRIBUTOR, 1_000e6);
        vm.prank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);

        realFd = uint64(block.timestamp + 1 days);
        realA = _createEnrollFund("halmos-a");
        realB = _createEnrollFund("halmos-b");
    }

    // ---------------------------------------------------------------------------------------------
    // (a) For every t: activateProject and the funded triggerFundingRefund (ActivationDeadlineMissed)
    //     never both succeed. Two escrows in the same state are used so both calls see the same t.
    // ---------------------------------------------------------------------------------------------

    /// @dev Real Registry + Coordinator, enrolled and fully funded; t symbolic.
    function check_a_realStack_activateAndFundedRefundNeverBoth(uint256 t) public {
        vm.assume(t >= block.timestamp && t <= type(uint64).max);
        vm.warp(t);
        (bool activated,) = address(realA).call(abi.encodeCall(MilestoneEscrow.activateProject, ()));
        (bool refunded,) = address(realB).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        assert(!(activated && refunded));
        // Liveness side of I4: after the funding deadline at least one exit exists.
        if (t > realFd) assert(activated || refunded);
        // Exact boundaries: activation only up to activationDeadline, funded refund only after it.
        uint64 ad = realA.activationDeadline();
        if (activated) assert(t <= ad);
        if (refunded) assert(t > ad);
    }

    /// @dev Escrow deployed directly with symbolic funding deadline and an EOA reviewer (no enrollment
    /// binding): the time logic alone, for every fd the constructor accepts and every t.
    function check_a_symbolicDeadline_activateAndFundedRefundNeverBoth(uint64 fd, uint64 d0, uint256 t) public {
        MilestoneEscrow a = _directEscrow(fd, d0);
        MilestoneEscrow b = _directEscrow(fd, d0);
        _fund(a);
        _fund(b);
        vm.assume(t >= block.timestamp && t <= type(uint64).max);
        vm.warp(t);
        (bool activated,) = address(a).call(abi.encodeCall(MilestoneEscrow.activateProject, ()));
        (bool refunded,) = address(b).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        assert(!(activated && refunded));
        if (t > fd) assert(activated || refunded);
    }

    // ---------------------------------------------------------------------------------------------
    // (b) Every deadline set the constructor accepts satisfies
    //     D0 >= activationDeadline + 1 day, D[i] >= D[i-1] + 2R + Y + 1 day, fd <= now + 90 days,
    //     last D <= now + 730 days, R <= 30 days and Y <= 30 days, for symbolic fd, R, Y and deadlines
    //     (EOA reviewer: any R, Y).
    // ---------------------------------------------------------------------------------------------

    function check_b_constructorEnforcesSpacing_threeMilestones(
        uint64 fd,
        uint64 review,
        uint64 retry,
        uint64 d0,
        uint64 d1,
        uint64 d2
    ) public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](3);
        inputs[0] = MilestoneEscrow.MilestoneInput(10e6, d0, keccak256("c0"));
        inputs[1] = MilestoneEscrow.MilestoneInput(10e6, d1, keccak256("c1"));
        inputs[2] = MilestoneEscrow.MilestoneInput(10e6, d2, keccak256("c2"));
        MilestoneEscrow e;
        try new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER_EOA, GOAL, fd, review, retry, inputs
        ) returns (
            MilestoneEscrow created
        ) {
            e = created;
        } catch {
            return; // rejected configurations are out of scope
        }
        uint256 ad = e.activationDeadline();
        assert(ad == uint256(fd) + ACTIVATION_WINDOW);
        uint256 step = 2 * uint256(review) + uint256(retry) + MILESTONE_BUFFER;
        uint256 s0 = e.getMilestone(0).submissionDeadline;
        uint256 s1 = e.getMilestone(1).submissionDeadline;
        uint256 s2 = e.getMilestone(2).submissionDeadline;
        assert(s0 == d0 && s1 == d1 && s2 == d2);
        assert(s0 >= ad + MILESTONE_BUFFER);
        assert(s1 >= s0 + step);
        assert(s2 >= s1 + step);
        _assertCaps(fd, review, retry, s2);
    }

    function check_b_constructorEnforcesSpacing_twoMilestones(
        uint64 fd,
        uint64 review,
        uint64 retry,
        uint64 d0,
        uint64 d1
    ) public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(15e6, d0, keccak256("c0"));
        inputs[1] = MilestoneEscrow.MilestoneInput(15e6, d1, keccak256("c1"));
        MilestoneEscrow e;
        try new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER_EOA, GOAL, fd, review, retry, inputs
        ) returns (
            MilestoneEscrow created
        ) {
            e = created;
        } catch {
            return;
        }
        uint256 ad = e.activationDeadline();
        uint256 s0 = e.getMilestone(0).submissionDeadline;
        uint256 s1 = e.getMilestone(1).submissionDeadline;
        assert(ad == uint256(fd) + ACTIVATION_WINDOW);
        assert(s0 >= ad + MILESTONE_BUFFER);
        assert(s1 >= s0 + 2 * uint256(review) + uint256(retry) + MILESTONE_BUFFER);
        _assertCaps(fd, review, retry, s1);
    }

    /// @dev Same property through the REAL Registry + Coordinator binding (R = Y = 48h forced by
    /// UnsupportedCoordinatorTerms); deadlines and fd symbolic.
    function check_b_realRegistry_spacing(uint64 fd, uint64 d0, uint64 d1) public {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
        inputs[0] = MilestoneEscrow.MilestoneInput(15e6, d0, keccak256("c0"));
        inputs[1] = MilestoneEscrow.MilestoneInput(15e6, d1, keccak256("c1"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "halmos-sym", keccak256("meta"), "ipfs://meta", address(coordinator), GOAL, fd, 48 hours, 48 hours, inputs
        );
        vm.prank(CREATOR);
        (bool success, bytes memory ret) =
            address(registry).call(abi.encodeCall(ProjectRegistry.createProject, (input)));
        if (!success) return;
        (, address escrow) = abi.decode(ret, (bytes32, address));
        MilestoneEscrow e = MilestoneEscrow(escrow);
        uint256 ad = e.activationDeadline();
        uint256 s0 = e.getMilestone(0).submissionDeadline;
        uint256 s1 = e.getMilestone(1).submissionDeadline;
        assert(ad == uint256(fd) + ACTIVATION_WINDOW);
        assert(s0 >= ad + MILESTONE_BUFFER);
        assert(s1 >= s0 + 7 days); // 2R + Y + 1 day with R = Y = 48h
        _assertCaps(fd, 48 hours, 48 hours, s1);
    }

    // ------------------------------------------ helpers ------------------------------------------

    function _assertCaps(uint256 fd, uint256 review, uint256 retry, uint256 last) internal view {
        assert(fd <= block.timestamp + MAX_FUNDING_DURATION);
        assert(last <= block.timestamp + MAX_PROJECT_DURATION);
        assert(review <= MAX_REVIEW_PERIOD);
        assert(retry <= MAX_RETRY_PERIOD);
    }

    function _createEnrollFund(string memory slug) internal returns (MilestoneEscrow e) {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(GOAL, realFd + ACTIVATION_WINDOW + MILESTONE_BUFFER, keccak256("c0"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            slug, keccak256("meta"), "ipfs://meta", address(coordinator), GOAL, realFd, 48 hours, 48 hours, inputs
        );
        vm.prank(CREATOR);
        (bytes32 id, address escrow) = registry.createProject(input);
        vm.prank(CREATOR);
        coordinator.registerProject(id);
        e = MilestoneEscrow(escrow);
        _fund(e);
    }

    function _directEscrow(uint64 fd, uint64 d0) internal returns (MilestoneEscrow) {
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(GOAL, d0, keccak256("c0"));
        try new MilestoneEscrow(
            IERC20(address(token)), CREATOR, REVIEWER_EOA, GOAL, fd, 1 hours, 1 hours, inputs
        ) returns (
            MilestoneEscrow created
        ) {
            return created;
        } catch {
            vm.assume(false); // only configurations the constructor accepts
        }
        return MilestoneEscrow(address(0));
    }

    function _fund(MilestoneEscrow e) internal {
        vm.prank(CONTRIBUTOR);
        token.approve(address(e), GOAL);
        vm.prank(CONTRIBUTOR);
        e.contribute(GOAL);
        assert(e.totalContributed() == GOAL);
    }
}
