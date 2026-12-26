// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @notice Section 2.2: who may never be drawn. Each word is chosen to hit the excluded seat first.
contract ExclusionsTest is ReviewBase {
    bytes32 private id;
    MilestoneEscrow private escrow;

    /// @dev Seats 0 to 11 are the usual wallets, 12 is the creator, 13 and 14 are two funders.
    function setUp() public {
        _deploy();
        _seats(12);
        _seat(creator);
        _seat(funder);
        _seat(stranger);
        _skip(7 days);
        (id, escrow) = _project(_amounts(200 * UNIT, 300 * UNIT));
        _fund(escrow, funder, 499 * UNIT);
        _fund(escrow, stranger, 1 * UNIT);
    }

    /// @dev Submits and draws with a word whose first picks are `first`, then expects `expected` as the reviewer.
    function _expectReviewer(uint256[3] memory first, uint256 expected) private {
        uint256 snapshot = pool.liveSeats();
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor(first, snapshot));
        _process();
        (,, uint32[] memory seats) = pool.drawResult(draw);
        _eq(seats.length, 1, "one reviewer");
        _eq(seats[0], expected, "drawn seat");
    }

    function _expectPanel(uint256 caseId, uint256 draw, uint256 word, uint256[3] memory expected) private {
        _word(draw, word);
        _process();
        (,, uint32[] memory seats) = pool.drawResult(draw);
        for (uint256 i = 0; i < 3; ++i) {
            _eq(seats[i], expected[i], "drawn juror");
        }
        _eq(court.getCase(caseId).drawPlusOne, draw + 1, "draw of the case");
    }

    /// @dev A word whose picks start with `head`, whose later picks are read back to know whom to expect.
    function _firstValid(uint256 word, uint256 snapshot, bool[] memory banned, uint256 count)
        private
        pure
        returns (uint256[3] memory picked)
    {
        uint256 found;
        for (uint256 i = 0; found < count; ++i) {
            uint256 index = uint256(keccak256(abi.encode(word, i))) % snapshot;
            bool skip = banned[index];
            for (uint256 k = 0; k < found; ++k) {
                if (picked[k] == index) skip = true;
            }
            if (!skip) picked[found++] = index;
        }
    }

    function test_reviewer_notTheCreator() public {
        _expectReviewer([uint256(12), 5, 6], 5);
    }

    function test_reviewer_notAFunderHoweverSmall() public {
        _expectReviewer([uint256(13), 14, 7], 7);
    }

    /// @dev Earlier reviewers of the milestone are out, whichever way their attempt ended.
    function test_reviewer_notAnEarlierReviewer() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _expectReviewer([uint256(0), 0, 1], 1);
        _skip(2 days + 1);
        coordinator.settle(id, 0, 2);
        _expectReviewer([uint256(1), 0, 2], 2);
        _decide(id, escrow, REJECTED);
        _skip(3 days + 1);
        coordinator.settle(id, 0, 3);
        _skip(1);
        _expectReviewer([uint256(2), 0, 3], 3);
    }

    function test_reviewer_mayReviewTheNextMilestone() public {
        _held(id, escrow, 0, true);
        _skip(3 days + 1);
        coordinator.settle(id, 0, 1);
        _skip(1);
        _yes(!coordinator.isParty(id, 1, 1, reviewers[0]), "no party in milestone 1");
        _expectReviewer([uint256(0), 1, 2], 0);
    }

    function test_jurorOfAnEarlierAttemptMayBeDrawnAgain() public {
        _held(id, escrow, 0, true);
        _judge(_panel(id, escrow, funder, [uint256(1), 2, 3]), [2, 2, 2]);
        coordinator.settle(id, 0, 1);
        _expectReviewer([uint256(1), 4, 5], 1);
    }

    /// @dev Creator, funders, the reviewer in question, an earlier reviewer and the challenger are all skipped.
    function test_panel_exclusions() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _held(id, escrow, 1, true);
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, reviewers[2]);
        bool[] memory banned = new bool[](15);
        banned[0] = banned[1] = banned[2] = banned[12] = banned[13] = banned[14] = true;
        // Words that start with three excluded seats, in two mixes that together name all six.
        uint256 snap = vmx.snapshotState();
        uint256 word = _wordFor([uint256(0), 1, 2], 15);
        _expectPanel(caseId, draw, word, _firstValid(word, 15, banned, 3));
        vmx.revertToState(snap);
        word = _wordFor([uint256(12), 13, 14], 15);
        _expectPanel(caseId, draw, word, _firstValid(word, 15, banned, 3));
    }

    /// @dev One wallet cannot take two chairs, even when the word hits it twice.
    function test_panel_threeDifferentWallets() public {
        _held(id, escrow, 0, true);
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, funder);
        bool[] memory banned = new bool[](15);
        banned[0] = banned[12] = banned[13] = banned[14] = true;
        uint256 word = _wordFor([uint256(5), 5, 5], 15);
        uint256[3] memory expected = _firstValid(word, 15, banned, 3);
        _yes(expected[0] == 5 && expected[1] != 5 && expected[2] != 5, "the word repeats seat 5");
        _expectPanel(caseId, draw, word, expected);
    }

    /// @dev Leaving and coming back with a new seat does not wash off having reviewed the milestone.
    function test_oldExitedSeatStillExcludesTheWallet() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        address back = reviewers[0];
        vm.prank(back);
        pool.requestExit(0);
        vm.prank(back);
        pool.withdrawSeat(0);
        assertEq(pool.seatOwner(0), back);
        assertEq(coordinator.reviewerOf(id, 0, 1), back);
        uint256 fresh = _seat(back);
        _eq(fresh, 15, "new seat");
        _skip(7 days);
        uint256 index = pool.seat(fresh).position;
        _expectReviewerIndex(index, fresh);
    }

    function _expectReviewerIndex(uint256 index, uint256 seatId) private {
        uint256 snapshot = pool.liveSeats();
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor(index, snapshot));
        _process();
        (,, uint32[] memory seats) = pool.drawResult(draw);
        _eq(seats.length, 1, "somebody else was drawn");
        _yes(seats[0] != seatId, "the returning wallet was drawn again");
        // And it cannot sit on the panel of the later attempt either.
        _decide(id, escrow, APPROVED);
        _give(address(0x51), 0);
        (, uint256 panel) = _challenge(id, escrow, address(0x51));
        _word(panel, _wordFor(index, pool.liveSeats()));
        _process();
        (,, seats) = pool.drawResult(panel);
        _eq(seats.length, 3, "a full panel");
        for (uint256 i = 0; i < 3; ++i) {
            _yes(pool.seatOwner(seats[i]) != reviewers[0], "the returning wallet judges its own milestone");
        }
    }

    function test_isPartyAndIsExcluded() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _held(id, escrow, 1, true);
        uint256 caseId = _challengeFree(id, escrow, reviewers[2]);
        address[6] memory who = [creator, funder, stranger, reviewers[0], reviewers[1], reviewers[2]];
        bool[6] memory partyAt1 = [true, true, true, true, false, false];
        bool[6] memory partyAt2 = [true, true, true, true, true, false];
        bool[6] memory partyNext = [true, true, true, false, false, false];
        for (uint256 i = 0; i < 6; ++i) {
            assertEq(coordinator.isParty(id, 0, 1, who[i]) ? 1 : 0, partyAt1[i] ? 1 : 0);
            assertEq(coordinator.isParty(id, 0, 2, who[i]) ? 1 : 0, partyAt2[i] ? 1 : 0);
            assertEq(coordinator.isParty(id, 1, 1, who[i]) ? 1 : 0, partyNext[i] ? 1 : 0);
            _yes(court.isExcluded(caseId, who[i]), "all six are excluded from the panel");
        }
        _yes(!court.isExcluded(caseId, reviewers[3]), "others are not");
        _yes(!coordinator.isParty(id, 0, 2, reviewers[3]), "others are not");
        // Tags of the Coordinator are the order in which draws were asked for: attempt 1, then attempt 2.
        _yes(coordinator.isExcluded(1, creator) && coordinator.isExcluded(1, funder), "creator and funder");
        _yes(coordinator.isExcluded(1, reviewers[0]), "reviewer of attempt 1 is out of attempt 2");
        _yes(!coordinator.isExcluded(1, reviewers[2]), "a challenger may review");
    }

    /// @dev Someone who took part in another project is not excluded here.
    function test_exclusionIsPerProject() public {
        address other = address(0xF0002);
        _seat(other);
        (bytes32 second, MilestoneEscrow secondEscrow) = _project(_amounts(100 * UNIT));
        _fund(secondEscrow, other, 100 * UNIT);
        _yes(coordinator.isParty(second, 0, 1, other), "party there");
        _yes(!coordinator.isParty(id, 0, 1, other), "not here");
        _yes(!coordinator.isParty(second, 0, 1, funder), "and the other way round");
    }

    function test_nobodyLeftMeansFailedAndNoLock() public {
        // Everybody but the parties leaves, so only excluded seats remain in the list.
        for (uint256 i = 0; i < 12; ++i) {
            vm.prank(reviewers[i]);
            pool.requestExit(i);
        }
        _skip(1);
        uint256 draw = _submit(id, escrow);
        _word(draw, 1);
        _process();
        _status(draw, IReviewerPool.Status.Failed);
        for (uint256 i = 12; i < 15; ++i) {
            _yes(!pool.seat(i).reviewing, "no party was locked");
        }
    }
}
