// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// V2 invariant suite for docs/V2_SPEC.vi.md section 2.4 (I1-I4) plus the G2-H1 layer (a) property
// "an escrow bound to a Coordinator never holds funds before enrollment".
//
// Two escrows are driven by one handler:
//   E0: legacy EOA reviewer, so every Active path (approve, reject, timeouts, finalize) is reachable;
//   E1: created by ProjectRegistry with the real ReviewCoordinator, so enrollment is real.
// Ghost state is computed only from constructor inputs, token balance deltas observed around each
// call, and block.timestamp. The escrow's own getters are used only on the "actual" side.

import {TestBase, Vm} from "../TestBase.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../src/ReviewCoordinator.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {IERC20} from "../../src/interfaces/IERC20.sol";

contract EscrowV2Handler {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint64 internal constant WINDOW = 7 days; // independent copy of ACTIVATION_WINDOW

    address public constant creator = address(0xC0FFEE);
    address public constant reviewer = address(0xBEEF);
    MockUSDC public immutable token;
    ReviewCoordinator public immutable coordinator;
    bytes32 public immutable coordinatorProjectId;
    MilestoneEscrow[2] internal escrows;
    address[] internal actors;

    // Ghost state, per escrow index.
    uint256[2] public ghostGoal;
    uint256[2] public ghostFundingDeadline;
    uint256[2] public ghostActivationDeadline;
    uint256[2] public ghostIn; // sum of contributor balance decreases on successful contribute
    uint256[2] public ghostOut; // sum of balance increases on successful claim/withdraw
    mapping(uint256 => mapping(address => uint256)) public ghostContributed;
    mapping(uint256 => mapping(address => uint256)) public ghostRefunded;
    bool public ghostEnrolled; // E1 only: set when registerProject succeeds
    bool public ghostActivated0;
    bool public ghostActivated1;

    // Violations observed at call time (asserted by the invariant functions).
    uint256 public fundedBeforeEnrollment;
    uint256 public activationOutsideWindow;
    uint256 public fundedRefundInsideWindow;
    uint256 public underfundedRefundBeforeDeadline;

    // Coverage counters (reported by the afterInvariant-style check below).
    uint256 public activations;
    uint256 public fundedRefunds;
    uint256 public underfundedRefunds;
    uint256 public claims;
    uint256 public boundaryWarps;

    constructor(
        MockUSDC token_,
        ReviewCoordinator coordinator_,
        bytes32 coordinatorProjectId_,
        MilestoneEscrow[2] memory escrows_,
        uint256[2] memory goals,
        uint256[2] memory fundingDeadlines,
        address[] memory actors_
    ) {
        token = token_;
        coordinator = coordinator_;
        coordinatorProjectId = coordinatorProjectId_;
        for (uint256 i; i < 2; ++i) {
            escrows[i] = escrows_[i];
            ghostGoal[i] = goals[i];
            ghostFundingDeadline[i] = fundingDeadlines[i];
            ghostActivationDeadline[i] = fundingDeadlines[i] + WINDOW;
        }
        actors = actors_;
    }

    function escrowAt(uint256 i) external view returns (MilestoneEscrow) {
        return escrows[i];
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function actorAt(uint256 i) external view returns (address) {
        return actors[i];
    }

    // ------------------------------------------------------------------ actions

    function enroll() external {
        vm.prank(creator);
        (bool ok,) =
            address(coordinator).call(abi.encodeCall(ReviewCoordinator.registerProject, (coordinatorProjectId)));
        if (ok) ghostEnrolled = true;
    }

    function contribute(uint256 escrowSeed, uint256 actorSeed, uint256 amountSeed) external {
        uint256 i = escrowSeed % 2;
        address actor = actors[actorSeed % actors.length];
        uint256 remaining = ghostGoal[i] > ghostIn[i] ? ghostGoal[i] - ghostIn[i] : 0;
        uint256 amount = 1 + (amountSeed % (remaining == 0 ? 1 : remaining));
        uint256 before = token.balanceOf(actor);
        vm.prank(actor);
        (bool ok,) = address(escrows[i]).call(abi.encodeCall(MilestoneEscrow.contribute, (amount)));
        if (!ok) return;
        uint256 paid = before - token.balanceOf(actor);
        ghostIn[i] += paid;
        ghostContributed[i][actor] += paid;
        if (i == 1 && !ghostEnrolled) ++fundedBeforeEnrollment;
    }

    function activate(uint256 escrowSeed) external {
        uint256 i = escrowSeed % 2;
        (bool ok,) = address(escrows[i]).call(abi.encodeCall(MilestoneEscrow.activateProject, ()));
        if (!ok) return;
        ++activations;
        if (i == 0) ghostActivated0 = true;
        else ghostActivated1 = true;
        if (block.timestamp > ghostActivationDeadline[i]) ++activationOutsideWindow;
    }

    function fundingRefund(uint256 escrowSeed) external {
        uint256 i = escrowSeed % 2;
        bool funded = ghostIn[i] == ghostGoal[i];
        (bool ok,) = address(escrows[i]).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        if (!ok) return;
        if (funded) {
            ++fundedRefunds;
            if (block.timestamp <= ghostActivationDeadline[i]) ++fundedRefundInsideWindow;
        } else {
            ++underfundedRefunds;
            if (block.timestamp <= ghostFundingDeadline[i]) ++underfundedRefundBeforeDeadline;
        }
    }

    function claim(uint256 escrowSeed, uint256 actorSeed) external {
        uint256 i = escrowSeed % 2;
        address actor = actors[actorSeed % actors.length];
        uint256 before = token.balanceOf(actor);
        vm.prank(actor);
        (bool ok,) = address(escrows[i]).call(abi.encodeCall(MilestoneEscrow.claimRefund, ()));
        if (!ok) return;
        ++claims;
        uint256 received = token.balanceOf(actor) - before;
        ghostOut[i] += received;
        ghostRefunded[i][actor] += received;
    }

    function withdrawCreator(uint256 escrowSeed) external {
        uint256 i = escrowSeed % 2;
        uint256 before = token.balanceOf(creator);
        vm.prank(creator);
        (bool ok,) = address(escrows[i]).call(abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()));
        if (ok) ghostOut[i] += token.balanceOf(creator) - before;
    }

    function submit(uint256 escrowSeed, uint256 seed) external {
        MilestoneEscrow e = escrows[escrowSeed % 2];
        uint256 id = e.currentMilestoneId();
        vm.prank(creator);
        (bool ok,) = address(e)
            .call(abi.encodeCall(MilestoneEscrow.submitEvidence, (id, keccak256(abi.encode(seed)), "ipfs://inv")));
        ok;
    }

    function approve() external {
        MilestoneEscrow e = escrows[0];
        vm.prank(reviewer);
        (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.approveMilestone, (e.currentMilestoneId())));
        ok;
    }

    function reject() external {
        MilestoneEscrow e = escrows[0];
        vm.prank(reviewer);
        (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.rejectMilestone, (e.currentMilestoneId())));
        ok;
    }

    function finalize(uint256 escrowSeed) external {
        MilestoneEscrow e = escrows[escrowSeed % 2];
        (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.finalizeMilestone, (e.currentMilestoneId())));
        ok;
    }

    function processTimeout(uint256 escrowSeed) external {
        MilestoneEscrow e = escrows[escrowSeed % 2];
        (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (e.currentMilestoneId())));
        ok;
    }

    function advanceTime(uint32 secondsSeed) external {
        vm.warp(block.timestamp + 1 + (secondsSeed % 3 days));
    }

    /// Forward-only jump to one of fd, fd+1, ad-1, ad, ad+1 of either escrow.
    function warpToBoundary(uint256 escrowSeed, uint256 pointSeed) external {
        uint256 i = escrowSeed % 2;
        uint256 k = pointSeed % 5;
        uint256 t;
        if (k == 0) t = ghostFundingDeadline[i];
        else if (k == 1) t = ghostFundingDeadline[i] + 1;
        else if (k == 2) t = ghostActivationDeadline[i] - 1;
        else if (k == 3) t = ghostActivationDeadline[i];
        else t = ghostActivationDeadline[i] + 1;
        if (t <= block.timestamp) return;
        ++boundaryWarps;
        vm.warp(t);
    }
}

contract MilestoneEscrowV2InvariantTest is TestBase {
    error ProbeResult(bool ok);

    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    struct FuzzArtifactSelector {
        string artifact;
        bytes4[] selectors;
    }

    struct FuzzInterface {
        address addr;
        string[] artifacts;
    }

    uint256 internal constant BORN = 1_000_000; // T0 of both escrows
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);

    MockUSDC internal token;
    EscrowV2Handler internal handler;
    address[] internal invariantTargets;

    function setUp() public {
        vm.warp(BORN);
        token = new MockUSDC(10_000e6);
        ProjectRegistry registry = new ProjectRegistry(token);
        ReviewCoordinator coordinator = new ReviewCoordinator(registry);

        // E0: legacy EOA reviewer, 3 milestones, R 2d / Y 3d (minimum spacing 2R + Y + 1d = 8d).
        uint256 fd0 = block.timestamp + 5 days;
        MilestoneEscrow.MilestoneInput[] memory m0 = new MilestoneEscrow.MilestoneInput[](3);
        m0[0] = MilestoneEscrow.MilestoneInput(300e6, uint64(fd0 + 7 days + 1 days), keccak256("one"));
        m0[1] = MilestoneEscrow.MilestoneInput(300e6, uint64(fd0 + 7 days + 9 days), keccak256("two"));
        m0[2] = MilestoneEscrow.MilestoneInput(400e6, uint64(fd0 + 7 days + 17 days), keccak256("three"));
        MilestoneEscrow e0 =
            new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, 1_000e6, uint64(fd0), 2 days, 3 days, m0);

        // E1: Registry + real Coordinator, 48h/48h terms, 1 milestone.
        uint256 fd1 = block.timestamp + 2 days;
        MilestoneEscrow.MilestoneInput[] memory m1 = new MilestoneEscrow.MilestoneInput[](1);
        m1[0] = MilestoneEscrow.MilestoneInput(500e6, uint64(fd1 + 7 days + 1 days), keccak256("solo"));
        vm.prank(CREATOR);
        (bytes32 id, address e1) = registry.createProject(
            ProjectRegistry.ProjectInput(
                "inv-v2",
                keccak256("meta"),
                "ipfs://meta",
                address(coordinator),
                500e6,
                uint64(fd1),
                48 hours,
                48 hours,
                m1
            )
        );

        address[] memory actors = new address[](3);
        actors[0] = address(0xA11CE);
        actors[1] = address(0xB0B);
        actors[2] = address(0xCA401);
        for (uint256 i; i < actors.length; ++i) {
            token.transfer(actors[i], 1_000e6);
            vm.startPrank(actors[i]);
            token.approve(address(e0), type(uint256).max);
            token.approve(e1, type(uint256).max);
            vm.stopPrank();
        }
        token.transfer(CREATOR, 100e6);
        vm.prank(CREATOR);
        token.approve(address(coordinator), type(uint256).max);

        handler = new EscrowV2Handler(
            token, coordinator, id, [e0, MilestoneEscrow(e1)], [uint256(1_000e6), uint256(500e6)], [fd0, fd1], actors
        );
        invariantTargets.push(address(handler));
    }

    function targetContracts() external view returns (address[] memory) {
        return invariantTargets;
    }

    function targetSelectors() external pure returns (FuzzSelector[] memory values) {}
    function excludeSelectors() external pure returns (FuzzSelector[] memory values) {}
    function targetArtifactSelectors() external pure returns (FuzzArtifactSelector[] memory values) {}
    function targetArtifacts() external pure returns (string[] memory values) {}
    function excludeArtifacts() external pure returns (string[] memory values) {}
    function targetSenders() external pure returns (address[] memory values) {}
    function excludeSenders() external pure returns (address[] memory values) {}
    function excludeContracts() external pure returns (address[] memory values) {}
    function targetInterfaces() external pure returns (FuzzInterface[] memory values) {}

    /// Runs `data` against `target` and undoes it by reverting; returns whether it succeeded.
    function probe(address target, bytes calldata data) external {
        (bool ok,) = target.call(data);
        revert ProbeResult(ok);
    }

    function _succeeds(address target, bytes memory data) internal returns (bool) {
        try this.probe(target, data) {
            revert("probe must revert");
        } catch (bytes memory reason) {
            require(bytes4(reason) == ProbeResult.selector, "unexpected probe failure");
            bytes memory payload = new bytes(reason.length - 4);
            for (uint256 i; i < payload.length; ++i) {
                payload[i] = reason[i + 4];
            }
            return abi.decode(payload, (bool));
        }
    }

    function _inFunding(MilestoneEscrow e) internal view returns (bool) {
        return e.projectState() == MilestoneEscrow.ProjectState.Funding;
    }

    /// I1: after ad, an escrow still in Funding can always be moved to Refundable by anyone.
    /// With a number: whatever the state, the exit opens by max(t, T0 + 90 days) + 1 while underfunded and by
    /// max(t, T0 + 97 days) + 1 when fully funded (MAX_FUNDING_DURATION, plus ACTIVATION_WINDOW).
    /// Liveness on the other side: a funded (and, for E1, enrolled) escrow can be activated up to ad.
    function invariant_I1_FundingAlwaysHasAnExit() public {
        for (uint256 i; i < 2; ++i) {
            MilestoneEscrow e = handler.escrowAt(i);
            if (!_inFunding(e)) continue;
            bool refunds = _succeeds(address(e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            uint256 t = block.timestamp;
            if (t > handler.ghostActivationDeadline(i)) assertTrue(refunds);
            bool funded = handler.ghostIn(i) == handler.ghostGoal(i);
            uint256 latest = BORN + 90 days + (funded ? 7 days : 0);
            vm.warp((t > latest ? t : latest) + 1);
            assertTrue(_succeeds(address(e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ())));
            vm.warp(t);
            if (funded && t <= handler.ghostActivationDeadline(i)) {
                assertTrue(_succeeds(address(e), abi.encodeCall(MilestoneEscrow.activateProject, ())));
            }
        }
    }

    /// I2: no contributor receives more than they put in, per escrow.
    function invariant_I2_NoContributorWithdrawsMoreThanContributed() public view {
        for (uint256 i; i < 2; ++i) {
            for (uint256 a; a < handler.actorCount(); ++a) {
                address actor = handler.actorAt(a);
                assertTrue(handler.ghostRefunded(i, actor) <= handler.ghostContributed(i, actor));
            }
        }
    }

    /// I3: conservation. Token balance equals ghost in minus ghost out, outflows never exceed
    /// inflows, and the balance backs everything still owed.
    function invariant_I3_Conservation() public view {
        for (uint256 i; i < 2; ++i) {
            MilestoneEscrow e = handler.escrowAt(i);
            uint256 balance = token.balanceOf(address(e));
            assertEq(balance, handler.ghostIn(i) - handler.ghostOut(i));
            assertEq(e.totalContributed(), handler.ghostIn(i));
            assertTrue(e.totalCreatorWithdrawn() + e.totalRefunded() <= e.totalContributed());
            assertTrue(balance >= e.creatorWithdrawable() + e.remainingRefundPool());
        }
    }

    /// I4: no observed activation after ad, no observed funded refund at or before ad, no
    /// underfunded refund at or before fd; and for a funded escrow in Funding, activate and
    /// refund never both succeed at the same timestamp.
    function invariant_I4_WindowsNeverOverlap() public {
        assertEq(handler.activationOutsideWindow(), 0);
        assertEq(handler.fundedRefundInsideWindow(), 0);
        assertEq(handler.underfundedRefundBeforeDeadline(), 0);
        for (uint256 i; i < 2; ++i) {
            MilestoneEscrow e = handler.escrowAt(i);
            if (!_inFunding(e) || handler.ghostIn(i) != handler.ghostGoal(i)) continue;
            bool activates = _succeeds(address(e), abi.encodeCall(MilestoneEscrow.activateProject, ()));
            bool refunds = _succeeds(address(e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            assertTrue(!(activates && refunds));
        }
    }

    /// G2-H1 layer (a): the Coordinator-bound escrow never accepted funds before enrollment.
    function invariant_H1_NoFundsBeforeEnrollment() public view {
        assertEq(handler.fundedBeforeEnrollment(), 0);
        if (!handler.ghostEnrolled()) assertEq(token.balanceOf(address(handler.escrowAt(1))), 0);
    }
}
