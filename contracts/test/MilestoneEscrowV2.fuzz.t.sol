// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// V2 fuzz tests for docs/V2_SPEC.vi.md section 2.4: I4 (activation and funded refund windows are
// disjoint and together cover every second) and I5 (M1 cannot recur: on the latest valid path a
// milestone ends no later than the next submission deadline). Expectations are computed here from
// the inputs; the contract's own getters are never used to derive what the answer should be.

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

contract MilestoneEscrowV2FuzzTest is TestBase {
    error ProbeResult(bool ok);

    uint64 constant WINDOW = 7 days; // independent copy of MilestoneEscrow.ACTIVATION_WINDOW
    uint64 constant BUFFER = 1 days; // independent copy of MilestoneEscrow.MILESTONE_BUFFER
    address constant CREATOR = address(0xC0FFEE);
    address constant REVIEWER = address(0xBEEF);
    address constant ALICE = address(0xA11CE);
    uint256 constant GOAL = 1_000e6;

    MockUSDC token;

    function setUp() public {
        vm.warp(1_000_000);
        token = new MockUSDC(10_000e6);
        token.transfer(ALICE, 5_000e6);
    }

    /// Runs `data` against `target` and undoes it by reverting; returns whether the call succeeded.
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

    function _one(uint64 d0) internal pure returns (MilestoneEscrow.MilestoneInput[] memory m) {
        m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(GOAL, d0, keccak256("c0"));
    }

    function _two(uint64 d0, uint64 d1) internal pure returns (MilestoneEscrow.MilestoneInput[] memory m) {
        m = new MilestoneEscrow.MilestoneInput[](2);
        m[0] = MilestoneEscrow.MilestoneInput(GOAL / 2, d0, keccak256("c0"));
        m[1] = MilestoneEscrow.MilestoneInput(GOAL / 2, d1, keccak256("c1"));
    }

    // ------------------------------------------------------------------ I4

    /// For a fully funded escrow still in Funding, at every timestamp exactly one of activateProject
    /// and triggerFundingRefund succeeds: activation iff t <= fd + 7d, refund iff t > fd + 7d.
    function testFuzz_I4_WindowsDisjointAndCovering(uint32 fdSeed, uint8 mode, uint32 offsetSeed) public {
        uint64 fd = uint64(block.timestamp + bound(fdSeed, 1, 60 days));
        uint64 ad = fd + WINDOW; // expected, derived from inputs only
        MilestoneEscrow e =
            new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, 1, 1, _one(ad + BUFFER));
        vm.startPrank(ALICE);
        token.approve(address(e), GOAL);
        e.contribute(GOAL);
        vm.stopPrank();

        uint256 t;
        uint256 m = mode % 6;
        if (m == 0) t = ad - 1;
        else if (m == 1) t = ad;
        else if (m == 2) t = uint256(ad) + 1;
        else if (m == 3) t = fd;
        else if (m == 4) t = uint256(fd) + 1;
        else t = block.timestamp + bound(offsetSeed, 0, uint256(ad) + 30 days - block.timestamp);
        vm.warp(t);

        bool activates = _succeeds(address(e), abi.encodeCall(MilestoneEscrow.activateProject, ()));
        bool refunds = _succeeds(address(e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        assertTrue(activates != refunds);
        assertTrue(activates == (t <= ad));
    }

    // ------------------------------------------------------------------ M1 spacing formula

    /// The constructor accepts D1 iff D1 >= D0 + 2R + Y + 1 day, for any R and Y up to their caps.
    function testFuzz_M1_SpacingBoundary(uint32 rSeed, uint32 ySeed, uint32 d0Seed) public {
        uint64 r = uint64(bound(rSeed, 1, 30 days));
        uint64 y = uint64(bound(ySeed, 1, 30 days));
        uint64 fd = uint64(block.timestamp + 1 days);
        uint64 d0 = fd + WINDOW + BUFFER + uint64(bound(d0Seed, 0, 30 days));
        uint64 minimum = d0 + 2 * r + y + BUFFER;

        MilestoneEscrow ok =
            new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, r, y, _two(d0, minimum));
        assertEq(ok.getMilestone(1).submissionDeadline, minimum);

        try new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, r, y, _two(d0, minimum - 1)) {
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

    // ------------------------------------------------------------------ I5

    /// D1 within +/-8 seconds of the minimum, so the boundary is hit on most runs. The schedule must be
    /// accepted exactly when D1 is not below the minimum, so the I5 test cannot become vacuous.
    function _createNearMinimum(uint64 d0, uint64 r, uint64 y, int256 delta)
        internal
        returns (MilestoneEscrow e, uint64 d1)
    {
        uint64 fd = d0 - WINDOW - BUFFER;
        d1 = uint64(uint256(int256(uint256(d0) + 2 * r + y + BUFFER) + delta));
        try new MilestoneEscrow(IERC20(address(token)), CREATOR, REVIEWER, GOAL, fd, r, y, _two(d0, d1)) returns (
            MilestoneEscrow created
        ) {
            e = created;
            assertTrue(delta >= 0);
        } catch {
            assertTrue(delta < 0);
        }
    }

    /// For any D1 the constructor accepts and any valid timing of creator and reviewer (creator
    /// submits on time; reviewer rejects or times out once, then approves), the creator can still
    /// submit milestone 1 at or before D1. The second milestone deadline is fuzzed around the
    /// boundary, and only schedules the constructor accepts are simulated.
    function testFuzz_I5_LatestValidPathFitsBeforeNextDeadline(
        uint32 rSeed,
        uint32 ySeed,
        int8 gapDelta,
        bool timeoutFirst,
        uint32 submitSeed,
        uint32 decideSeed,
        uint32 resubmitSeed,
        uint32 approveSeed
    ) public {
        uint64 r = uint64(bound(rSeed, 1, 30 days));
        uint64 y = uint64(bound(ySeed, 1, 30 days));
        uint64 d0 = uint64(block.timestamp + 1 days) + WINDOW + BUFFER;
        (MilestoneEscrow e, uint64 d1) = _createNearMinimum(d0, r, y, int256(gapDelta % 9));
        if (address(e) == address(0)) return; // schedule rejected by M1: nothing to simulate

        vm.startPrank(ALICE);
        token.approve(address(e), GOAL);
        e.contribute(GOAL);
        vm.stopPrank();
        e.activateProject();

        // Creator submits at any time up to D0 (latest = D0).
        vm.warp(block.timestamp + bound(submitSeed, 0, d0 - block.timestamp));
        vm.prank(CREATOR);
        e.submitEvidence(0, keccak256("ev0"), "ipfs://ev0");
        uint256 reviewDeadline = block.timestamp + r;

        if (timeoutFirst) {
            // Reviewer stays silent. The timeout is permissionless and the creator, who needs the
            // retry, processes it in the first second it is allowed (a later call only eats the
            // creator's own margin, see the Gate 2 notes).
            vm.warp(reviewDeadline + 1);
            e.processMilestoneTimeout(0);
        } else {
            vm.warp(block.timestamp + bound(decideSeed, 0, r));
            vm.prank(REVIEWER);
            e.rejectMilestone(0);
        }
        // Retry deadline counted from the moment the rejection was recorded.
        uint256 retryDeadline = block.timestamp + y;
        vm.warp(block.timestamp + bound(resubmitSeed, 0, y));
        assertTrue(block.timestamp <= retryDeadline);
        vm.prank(CREATOR);
        e.submitEvidence(0, keccak256("ev0b"), "ipfs://ev0b");

        vm.warp(block.timestamp + bound(approveSeed, 0, r));
        vm.prank(REVIEWER);
        e.approveMilestone(0);
        e.finalizeMilestone(0);

        // The core I5 claim: milestone 0 finished at least one day minus one second before D1 (the
        // MILESTONE_BUFFER less the timeout's strict inequality), and milestone 1 is submittable.
        assertTrue(block.timestamp + BUFFER - 1 <= d1);
        vm.warp(d1);
        vm.prank(CREATOR);
        e.submitEvidence(1, keccak256("ev1"), "ipfs://ev1");
        assertEq(uint256(e.getMilestone(1).state), uint256(MilestoneEscrow.MilestoneState.Submitted));
    }
}
