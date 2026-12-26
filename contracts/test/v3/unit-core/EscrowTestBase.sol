// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {V3Base} from "../base/V3Base.sol";

/// @notice One escrow whose coordinator is a plain address of the test, so every callback can be made at any time.
abstract contract EscrowTestBase is V3Base {
    address internal constant COORD = address(0xC00D);
    uint256 internal constant START = 1_800_000_000;

    MilestoneEscrow internal escrow;

    function _setUpToken() internal {
        vm.warp(START);
        token = new MockUSDC(1_000_000_000 * UNIT);
    }

    /// @dev Funding stays open for 30 days, 30 days of work per milestone.
    function _open(uint256[] memory amounts) internal {
        escrow = new MilestoneEscrow(creator, COORD, IERC20(address(token)), uint64(_now() + 30 days), _terms(amounts));
    }

    function _wallet(address who, uint256 amount) internal {
        token.transfer(who, amount);
        vm.prank(who);
        token.approve(address(escrow), type(uint256).max);
    }

    function _pay(address who, uint256 amount) internal {
        _wallet(who, amount);
        vm.prank(who);
        escrow.contribute(amount);
    }

    /// @dev Two milestones of 100 and 200, funded by `funder`; workDeadline is now + 30 days.
    function _openFunded() internal {
        _open(_amounts(100 * UNIT, 200 * UNIT));
        _pay(funder, 300 * UNIT);
    }

    function _onSubmit() internal {
        vm.prank(COORD);
        escrow.onSubmit();
    }

    function _onDecision(bool approve) internal {
        vm.prank(COORD);
        escrow.onDecision(approve);
    }

    function _onChallenge() internal {
        vm.prank(COORD);
        escrow.onChallenge();
    }

    function _onVerdict(bool upheld) internal {
        vm.prank(COORD);
        escrow.onVerdict(upheld);
    }

    function _onUndecided() internal {
        vm.prank(COORD);
        escrow.onUndecided();
    }

    /// @dev Submit, approve, wait out the public days, release.
    function _release() internal {
        _onSubmit();
        _onDecision(true);
        _skip(3 days + 1);
        escrow.finalize();
    }

    /// @dev Submit and reject; the rejection takes effect.
    function _strike() internal {
        _onSubmit();
        _onDecision(false);
        _skip(3 days + 1);
        escrow.finalize();
    }

    function _assertPlace(IMilestoneEscrow.ProjectState state, IMilestoneEscrow.Stage stage) internal view {
        assertEq(uint256(escrow.state()), uint256(state));
        assertEq(uint256(escrow.stage()), uint256(stage));
    }

    function _assertState(IMilestoneEscrow.ProjectState state) internal view {
        assertEq(uint256(escrow.state()), uint256(state));
    }

    function _assertCounts(uint256 milestone, uint256 attempt, uint256 strikes) internal view {
        assertEq(escrow.current(), milestone);
        assertEq(escrow.attempt(), attempt);
        assertEq(escrow.strikes(), strikes);
    }

    function _assertResult(uint256 milestone, uint256 attempt, IMilestoneEscrow.Result expected) internal view {
        assertEq(uint256(escrow.result(milestone, attempt)), uint256(expected));
    }

    function _expectStage(uint256 milestone, uint256 attempt, IMilestoneEscrow.Stage stage) internal {
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.StageChanged(milestone, attempt, stage);
    }

    function _expectEnd(uint256 milestone, uint256 attempt, IMilestoneEscrow.Result result) internal {
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.AttemptEnded(milestone, attempt, result);
    }

    function _expectState(IMilestoneEscrow.ProjectState state) internal {
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.StateChanged(state);
    }
}
