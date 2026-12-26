// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @notice Section 4 for ReviewCoordinator and AppealCourt, and the relations that no constructor can check.
contract ReviewConstantsTest is ReviewBase {
    MilestoneEscrow private escrow;
    bytes32 private id;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    function test_coordinatorConstants() public view {
        _eq(coordinator.SEAT(), 200e6, "SEAT");
        _eq(coordinator.FEE(), 20e6, "FEE");
        _eq(coordinator.SILENT_SLASH(), 40e6, "SILENT_SLASH");
        _eq(coordinator.BUDGET_PER_MILESTONE(), 80e6, "BUDGET_PER_MILESTONE");
        _eq(coordinator.REVIEW_PERIOD(), 2 days, "REVIEW_PERIOD");
        _eq(coordinator.DRAW_WINDOW(), 14 days, "DRAW_WINDOW");
        _eq(coordinator.REDRAW_DELAY(), 6 days, "REDRAW_DELAY");
        _eq(coordinator.MIN_WALLETS(), 8, "MIN_WALLETS");
        assertEq(address(coordinator.POOL()), address(pool));
        assertEq(address(coordinator.REGISTRY()), address(registry));
        assertEq(coordinator.COURT(), address(court));
    }

    function test_courtConstants() public view {
        _eq(court.REVIEWER_SEAT(), 200e6, "REVIEWER_SEAT");
        _eq(court.BOND(), 75e6, "BOND");
        _eq(court.BOUNTY(), 40e6, "BOUNTY");
        _eq(court.NO_PANEL_FEE(), 20e6, "NO_PANEL_FEE");
        _eq(court.JUROR_FEE(), 15e6, "JUROR_FEE");
        _eq(court.MINORITY_SLASH(), 20e6, "MINORITY_SLASH");
        _eq(court.SILENT_SLASH(), 40e6, "SILENT_SLASH");
        _eq(court.COMMIT_PERIOD(), 2 days, "COMMIT_PERIOD");
        _eq(court.REVEAL_PERIOD(), 1 days, "REVEAL_PERIOD");
        _eq(court.DRAW_WINDOW(), 3 days, "DRAW_WINDOW");
        assertEq(address(court.POOL()), address(pool));
        assertEq(address(court.COORDINATOR()), address(coordinator));
    }

    /// @dev The relations of section 4 that the spec asks a unit test to hold, not a constructor.
    function test_relationsBetweenContracts() public view {
        _eq(coordinator.SEAT(), pool.SEAT(), "Coordinator and Pool seat");
        _eq(court.REVIEWER_SEAT(), pool.SEAT(), "Court and Pool seat");
        _yes(court.SILENT_SLASH() <= pool.RESERVE(), "a silent juror can always pay from a full reserve");
        _eq(
            coordinator.BUDGET_PER_MILESTONE(),
            uint256(escrow.MAX_ATTEMPTS()) * coordinator.FEE(),
            "budget covers every attempt"
        );
        _yes(
            coordinator.DRAW_WINDOW() + pool.DRAW_EXPIRY() + coordinator.REVIEW_PERIOD() < escrow.REVIEW_LIMIT(),
            "review fits in the escrow limit"
        );
        _yes(
            court.DRAW_WINDOW() + pool.DRAW_EXPIRY() + court.COMMIT_PERIOD() + court.REVEAL_PERIOD()
                < escrow.APPEAL_LIMIT(),
            "appeal fits in the escrow limit"
        );
        _yes(
            coordinator.REDRAW_DELAY() > coordinator.REVIEW_PERIOD() + escrow.CHALLENGE_WINDOW(),
            "a redraw outlasts a plain lock"
        );
    }

    /// @dev publicUntil must be exactly the end of the escrow's window, also when the challenge comes late.
    function test_publicUntilIsTheEscrowWindow() public {
        _held(id, escrow, 0, true);
        uint256 decidedAt = _now();
        _skip(2 days + 5 hours);
        uint256 caseId = _challengeFree(id, escrow, funder);
        _eq(court.getCase(caseId).publicUntil, decidedAt + 3 days, "publicUntil");
        _eq(escrow.CHALLENGE_WINDOW(), 3 days, "CHALLENGE_WINDOW");
        _eq(escrow.stageSince(), decidedAt, "a challenge does not move the clock");
    }
}
