// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {EscrowTestBase} from "./EscrowTestBase.sol";

/// @notice Every function of the escrow tried from every place of its state machine, written as one table.
/// "At" rows stand exactly on the deadline, "past" rows one second later, so the table is also the time-boundary table.
contract EscrowTransitionsTest is EscrowTestBase {
    enum Place {
        FundingAt,
        FundingPast,
        WorkingAt,
        WorkingPast,
        InReviewAt,
        InReviewPast,
        ApprovedAt,
        ApprovedPast,
        RejectedAt,
        RejectedPast,
        ApprovedUpheldAt,
        ChallengedApprovalAt,
        ChallengedApprovalPast,
        ChallengedRejectionAt,
        ChallengedRejectionPast,
        RefundableFromFunding,
        RefundableFromWorking,
        RefundableFromReview,
        RefundableFromHeld,
        RefundableFromChallenge,
        Completed
    }

    uint256 private constant FUNCTIONS = 12;

    function setUp() public {
        _setUpToken();
    }

    function _undecidedTimes(uint256 times) private {
        for (uint256 i = 0; i < times; ++i) {
            _onSubmit();
            _onUndecided();
        }
    }

    /// @dev Two milestones; only Completed goes past the first one.
    function _goTo(Place place) private {
        _open(_amounts(100 * UNIT, 200 * UNIT));
        _wallet(funder, 1000 * UNIT);
        vm.prank(funder);
        escrow.contribute(299 * UNIT);
        if (place == Place.FundingAt) return vm.warp(START + 30 days);
        if (place == Place.FundingPast) return vm.warp(START + 30 days + 1);
        if (place == Place.RefundableFromFunding) {
            vm.warp(START + 30 days + 1);
            return escrow.expire();
        }
        vm.prank(funder);
        escrow.contribute(1 * UNIT);
        if (place == Place.WorkingAt) return vm.warp(START + 30 days);
        if (place == Place.WorkingPast) return vm.warp(START + 30 days + 1);
        if (place == Place.RefundableFromWorking) {
            vm.warp(START + 30 days + 1);
            return escrow.expire();
        }
        if (place == Place.RefundableFromReview) return _undecidedTimes(4);
        if (place == Place.RefundableFromHeld) {
            _strike();
            _strike();
            return _strike();
        }
        if (place == Place.RefundableFromChallenge) _undecidedTimes(3);
        if (place == Place.Completed) {
            _release();
            return _release();
        }
        _onSubmit();
        if (place == Place.InReviewAt) return _skip(20 days);
        if (place == Place.InReviewPast) return _skip(20 days + 1);
        bool approve = place != Place.RejectedAt && place != Place.RejectedPast && place != Place.ChallengedRejectionAt
            && place != Place.ChallengedRejectionPast;
        _onDecision(approve);
        if (place == Place.ApprovedAt || place == Place.RejectedAt) return _skip(3 days);
        if (place == Place.ApprovedPast || place == Place.RejectedPast) return _skip(3 days + 1);
        // One day into the public window, so that the limit of the appeal is not a multiple of the decision time.
        _skip(1 days);
        _onChallenge();
        if (place == Place.ApprovedUpheldAt) {
            _onVerdict(true);
            return _skip(2 days);
        }
        if (place == Place.RefundableFromChallenge) return _onUndecided();
        if (place == Place.ChallengedApprovalAt || place == Place.ChallengedRejectionAt) return _skip(10 days);
        _skip(10 days + 1);
    }

    /// @dev Columns: contribute, onSubmit, onDecision(yes), onDecision(no), onChallenge, onVerdict(upheld),
    /// onVerdict(overturned), onUndecided, finalize, expire, withdraw, refund.
    /// W WrongState, E TooEarly, L TooLate, N NothingToDo. Lower case is success, and where the project then is:
    /// f Funding, w Working, i InReview, h Held, c Challenged, r Refundable, d Completed.
    function _row(Place place) private pure returns (bytes memory) {
        if (place == Place.FundingAt) return "fWWWWWWWWENW";
        if (place == Place.FundingPast) return "LWWWWWWWWrNW";
        if (place == Place.WorkingAt) return "WiWWWWWWWENW";
        if (place == Place.WorkingPast) return "WLWWWWWWWrNW";
        if (place == Place.InReviewAt) return "WWhhWWWwWENW";
        if (place == Place.InReviewPast) return "WWLLWWWwWwNW";
        if (place == Place.ApprovedAt) return "WWWWcWWWEWNW";
        if (place == Place.ApprovedPast) return "WWWWLWWWwWNW";
        if (place == Place.RejectedAt) return "WiWWcWWWEWNW";
        if (place == Place.RejectedPast) return "WiWWLWWWwWNW";
        if (place == Place.ApprovedUpheldAt) return "WWWWWWWWEWNW";
        if (place == Place.ChallengedApprovalAt) return "WWWWWhwwWENW";
        if (place == Place.ChallengedApprovalPast) return "WWWWWLLwWwNW";
        if (place == Place.ChallengedRejectionAt) return "WWWWWwwwWENW";
        if (place == Place.ChallengedRejectionPast) return "WWWWWLLwWwNW";
        if (place == Place.Completed) return "WWWWWWWWWWdW";
        return "WWWWWWWWWWNr"; // every way into Refundable
    }

    function _call(uint256 index) private returns (bool ok, bytes memory answer) {
        address who = COORD;
        bytes memory data;
        if (index == 0) (who, data) = (funder, abi.encodeCall(escrow.contribute, (UNIT / 2)));
        if (index == 1) data = abi.encodeCall(escrow.onSubmit, ());
        if (index == 2) data = abi.encodeCall(escrow.onDecision, (true));
        if (index == 3) data = abi.encodeCall(escrow.onDecision, (false));
        if (index == 4) data = abi.encodeCall(escrow.onChallenge, ());
        if (index == 5) data = abi.encodeCall(escrow.onVerdict, (true));
        if (index == 6) data = abi.encodeCall(escrow.onVerdict, (false));
        if (index == 7) data = abi.encodeCall(escrow.onUndecided, ());
        if (index == 8) (who, data) = (stranger, abi.encodeCall(escrow.finalize, ()));
        if (index == 9) (who, data) = (stranger, abi.encodeCall(escrow.expire, ()));
        if (index == 10) (who, data) = (creator, abi.encodeCall(escrow.withdraw, ()));
        if (index == 11) (who, data) = (funder, abi.encodeCall(escrow.refund, ()));
        vm.prank(who);
        (ok, answer) = address(escrow).call(data);
    }

    function _errorOf(bytes1 code) private pure returns (bytes4) {
        if (code == "W") return IMilestoneEscrow.WrongState.selector;
        if (code == "E") return IMilestoneEscrow.TooEarly.selector;
        if (code == "L") return IMilestoneEscrow.TooLate.selector;
        if (code == "N") return IMilestoneEscrow.NothingToDo.selector;
        return 0;
    }

    function _checkRow(Place place) private {
        _goTo(place);
        bytes memory row = _row(place);
        assertEq(row.length, FUNCTIONS);
        IMilestoneEscrow.ProjectState before = escrow.state();
        for (uint256 i = 0; i < FUNCTIONS; ++i) {
            string memory cell = string.concat("place ", vmx.toString(uint256(place)), " function ", vmx.toString(i));
            uint256 saved = vmx.snapshotState();
            (bool ok, bytes memory answer) = _call(i);
            bytes4 expected = _errorOf(row[i]);
            if (expected != 0) {
                require(!ok, string.concat(cell, " should fail"));
                require(keccak256(answer) == keccak256(abi.encodePacked(expected)), string.concat(cell, " wrong error"));
                require(escrow.state() == before, cell);
            } else {
                require(ok, string.concat(cell, " should work"));
                require(_isAt(row[i]), string.concat(cell, " wrong place"));
            }
            assertTrue(vmx.revertToState(saved));
        }
    }

    function _isAt(bytes1 code) private view returns (bool) {
        IMilestoneEscrow.ProjectState state = escrow.state();
        IMilestoneEscrow.Stage stage = escrow.stage();
        if (code == "f") return state == IMilestoneEscrow.ProjectState.Funding;
        if (code == "r") return state == IMilestoneEscrow.ProjectState.Refundable;
        if (code == "d") return state == IMilestoneEscrow.ProjectState.Completed;
        if (state != IMilestoneEscrow.ProjectState.Active) return false;
        if (code == "w") return stage == IMilestoneEscrow.Stage.Working;
        if (code == "i") return stage == IMilestoneEscrow.Stage.InReview;
        if (code == "h") return stage == IMilestoneEscrow.Stage.Held;
        if (code == "c") return stage == IMilestoneEscrow.Stage.Challenged;
        revert("unknown code");
    }

    function test_table_funding() public {
        _checkRow(Place.FundingAt);
        vm.warp(START);
        _checkRow(Place.FundingPast);
    }

    function test_table_working() public {
        _checkRow(Place.WorkingAt);
        vm.warp(START);
        _checkRow(Place.WorkingPast);
    }

    function test_table_inReview() public {
        _checkRow(Place.InReviewAt);
        vm.warp(START);
        _checkRow(Place.InReviewPast);
    }

    function test_table_heldApproval() public {
        _checkRow(Place.ApprovedAt);
        vm.warp(START);
        _checkRow(Place.ApprovedPast);
        vm.warp(START);
        _checkRow(Place.ApprovedUpheldAt);
    }

    function test_table_heldRejection() public {
        _checkRow(Place.RejectedAt);
        vm.warp(START);
        _checkRow(Place.RejectedPast);
    }

    function test_table_challengedApproval() public {
        _checkRow(Place.ChallengedApprovalAt);
        vm.warp(START);
        _checkRow(Place.ChallengedApprovalPast);
    }

    function test_table_challengedRejection() public {
        _checkRow(Place.ChallengedRejectionAt);
        vm.warp(START);
        _checkRow(Place.ChallengedRejectionPast);
    }

    function test_table_refundable() public {
        _checkRow(Place.RefundableFromFunding);
        vm.warp(START);
        _checkRow(Place.RefundableFromWorking);
        vm.warp(START);
        _checkRow(Place.RefundableFromReview);
        vm.warp(START);
        _checkRow(Place.RefundableFromHeld);
        vm.warp(START);
        _checkRow(Place.RefundableFromChallenge);
    }

    function test_table_completed() public {
        _checkRow(Place.Completed);
    }

    /// @dev Tried where the coordinator itself would succeed, so only the caller can be the reason.
    function _denied(bytes memory data) private {
        address[3] memory others = [creator, funder, stranger];
        for (uint256 i = 0; i < 3; ++i) {
            vm.prank(others[i]);
            (bool ok, bytes memory answer) = address(escrow).call(data);
            assertTrue(!ok);
            assertRevertReason(answer, abi.encodeWithSelector(IMilestoneEscrow.Unauthorized.selector));
        }
    }

    function test_callbacksOnlyForTheCoordinator() public {
        _openFunded();
        _denied(abi.encodeCall(escrow.onSubmit, ()));
        _onSubmit();
        _denied(abi.encodeCall(escrow.onDecision, (true)));
        _denied(abi.encodeCall(escrow.onDecision, (false)));
        _denied(abi.encodeCall(escrow.onUndecided, ()));
        _onDecision(true);
        _denied(abi.encodeCall(escrow.onChallenge, ()));
        _onChallenge();
        _denied(abi.encodeCall(escrow.onVerdict, (true)));
        _denied(abi.encodeCall(escrow.onVerdict, (false)));
        _denied(abi.encodeCall(escrow.onUndecided, ()));
        _assertPlace(IMilestoneEscrow.ProjectState.Active, IMilestoneEscrow.Stage.Challenged);
    }
}
