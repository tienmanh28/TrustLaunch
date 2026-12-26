// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {PoolTestBase} from "./PoolTestBase.sol";

/// @notice Who is drawn, when a draw fails, and what a step costs (spec 2.2, 2.3 and the row processDraws of 5.1).
/// Seats 0 to 3 are mature from START + 7 days on; the tests start at that second.
contract PoolDrawsTest is PoolTestBase {
    function setUp() public {
        _setUpPool();
        _seats(4);
        _skip(7 days);
    }

    function _nothing(uint256 maxTries) private {
        _fails(stranger, abi.encodeCall(pool.processDraws, (maxTries)), IReviewerPool.NothingToDo.selector);
    }

    /// @dev The helpers hash by hand; this pins them to the formula as the spec writes it.
    function testFuzz_helperUsesTheFormulaOfTheSpec(uint256 word, uint256 i, uint256 snapshot) public pure {
        snapshot = bound(snapshot, 1, type(uint32).max);
        assertEq(_pickAt(word, i, snapshot), uint256(keccak256(abi.encode(word, i))) % snapshot);
    }

    // ---------------------------------------------------------------- the simple cases

    function test_reviewerDraw() public {
        uint256 draw = _draw(coord, TAG, 1);
        _skip(1 hours);
        _word(draw, _wordFor(2, 4));
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawResolved(0, IReviewerPool.Status.Found);
        vm.prank(stranger);
        pool.processDraws(1);
        _assertFound(draw, _ids(2));
        assertTrue(pool.seat(2).reviewing);
        assertEq(pool.seat(2).duties, 0);
        assertEq(pool.head(), 1);
        _nothing(256);
    }

    function test_courtDraw() public {
        uint256 draw = _draw(jury, TAG, 3);
        _word(draw, _wordFor([uint256(3), 0, 2], 4));
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawResolved(0, IReviewerPool.Status.Found);
        pool.processDraws(3);
        _assertFound(draw, _ids(3, 0, 2));
        for (uint256 i = 0; i < 4; ++i) {
            assertEq(pool.seat(i).duties, i == 1 ? 0 : 1);
            assertTrue(!pool.seat(i).reviewing);
        }
    }

    function test_courtDraw_sameSeatTwice() public {
        uint256 draw = _draw(jury, TAG, 3);
        _word(draw, _wordForList(_ids(1, 1, 3, 0), 4));
        // Three steps are not enough, because the second one hit a seat that is already in.
        pool.processDraws(3);
        _assertDraw(draw, IReviewerPool.Status.Waiting, 0, _ids(1, 3));
        assertEq(pool.seat(1).duties, 1);
        pool.processDraws(1);
        _assertFound(draw, _ids(1, 3, 0));
        assertEq(pool.seat(1).duties, 1);
    }

    function test_processDraws_nothingToDo() public {
        _nothing(256);
        _nothing(0);
        uint256 draw = _draw(coord, TAG, 1);
        // The oldest draw waits for its word, up to and including one day.
        _nothing(256);
        _skip(1 days);
        _nothing(256);
        _word(draw, _wordFor(0, 4));
        _nothing(0);
        pool.processDraws(type(uint256).max);
        _assertFound(draw, _ids(0));
    }

    /// @dev Finishing the oldest draw must not cut short the wait of the next one in the same call.
    function test_processDraws_leavesTheNextDrawWaiting() public {
        uint256 first = _draw(coord, TAG, 1);
        uint256 second = _draw(jury, TAG, 1);
        _word(first, _wordFor(0, 4));
        pool.processDraws(256);
        _assertFound(first, _ids(0));
        _assertWaiting(second);
        assertEq(pool.head(), 1);

        _word(second, _wordFor(1, 4));
        pool.processDraws(256);
        _assertFound(second, _ids(1));
    }

    // ---------------------------------------------------------------- time

    function test_noWordForOneDayAndOneSecond() public {
        uint256 draw = _draw(coord, TAG, 1);
        _skip(1 days + 1);
        _nothing(0);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawResolved(0, IReviewerPool.Status.Failed);
        pool.processDraws(1);
        _assertFailed(draw);
        for (uint256 i = 0; i < 4; ++i) {
            assertTrue(!pool.seat(i).reviewing);
        }
    }

    function test_wordUsableForThreeDays() public {
        uint256 draw = _draw(coord, TAG, 1);
        _word(draw, _wordFor(0, 4));
        _skip(3 days);
        _process();
        _assertFound(draw, _ids(0));
    }

    function test_wordTooOldAfterThreeDays() public {
        uint256 draw = _draw(coord, TAG, 1);
        _word(draw, _wordFor(0, 4));
        _skip(3 days + 1);
        pool.processDraws(1);
        _assertFailed(draw);
        assertTrue(!pool.seat(0).reviewing);
    }

    function test_expiryReleasesSeatsAlreadyPicked() public {
        uint256 draw = _draw(jury, TAG, 3);
        _word(draw, _wordFor([uint256(0), 1, 2], 4));
        pool.processDraws(2);
        _assertDraw(draw, IReviewerPool.Status.Waiting, 0, _ids(0, 1));
        assertEq(pool.seat(0).duties, 1);
        _skip(3 days + 1);
        pool.processDraws(1);
        _assertFailed(draw);
        for (uint256 i = 0; i < 4; ++i) {
            assertEq(pool.seat(i).duties, 0);
            // Being let go is not the end of a review.
            assertEq(pool.seat(i).freedAt, 0);
        }
    }

    function test_silentDrawBlocksTheNextOnes() public {
        uint256 first = _draw(coord, TAG, 1);
        _skip(1);
        uint256 second = _draw(jury, TAG, 1);
        _word(second, _wordFor(1, 4));
        _nothing(256);
        _skip(1 days);
        // One step closes the silent draw, the next one is spent on the second.
        pool.processDraws(1);
        _assertFailed(first);
        _assertWaiting(second);
        pool.processDraws(1);
        _assertFound(second, _ids(1));
    }

    function test_deadDrawsCostOneStepEach() public {
        for (uint256 i = 0; i < 5; ++i) {
            _draw(coord, i, 1);
        }
        _skip(1 days + 1);
        pool.processDraws(2);
        assertEq(pool.head(), 2);
        pool.processDraws(2);
        assertEq(pool.head(), 4);
        pool.processDraws(9);
        assertEq(pool.head(), 5);
    }

    // ---------------------------------------------------------------- the frozen list

    function test_emptyListFailsWithoutAWord() public {
        for (uint256 i = 0; i < 4; ++i) {
            _exit(i);
            pool.prune(i);
        }
        uint256 a = _draw(coord, TAG, 1);
        uint256 b = _draw(jury, TAG, 3);
        // A seat that joins now is outside the list of both.
        _give(stranger, 240e6);
        vm.prank(stranger);
        pool.stake();
        pool.processDraws(1);
        _assertFailed(a);
        _assertWaiting(b);
        pool.processDraws(1);
        _assertFailed(b);
    }

    function test_newSeatsAreOutsideTheSnapshot() public {
        uint256 draw = _draw(coord, TAG, 1);
        _seats(3);
        // A word chosen so that counting seven seats would give seat 6 but counting four gives seat 1.
        uint256 word;
        while (_pickAt(word, 0, 4) != 1 || _pickAt(word, 0, 7) != 6) ++word;
        _word(draw, word);
        _process();
        _assertFound(draw, _ids(1));
    }

    function test_maturity() public {
        address ann = address(0xA11);
        uint256 id = _seat(ann);
        _skip(7 days - 1);
        uint256 early = _draw(coord, TAG, 1);
        _skip(1);
        uint256 onTime = _draw(coord, TAG, 1);
        // Maturing while the draw waits does not help: the time of the request counts.
        _word(early, _wordForList(_ids(4, 0), 5));
        _word(onTime, _wordFor(4, 5));
        _process();
        _assertFound(early, _ids(0));
        _assertFound(onTime, _ids(id));
    }

    function test_exitAroundTheRequest() public {
        _exit(0);
        _skip(1);
        // Seat 0 left one second before, seat 1 in the same second, seat 2 one second after.
        _exit(1);
        uint256 a = _draw(coord, 1, 1);
        uint256 b = _draw(coord, 2, 1);
        uint256 c = _draw(coord, 3, 1);
        _skip(1);
        _exit(2);
        _word(a, _wordForList(_ids(0, 3), 4));
        _word(b, _wordFor(1, 4));
        _word(c, _wordFor(2, 4));
        _process();
        _assertFound(a, _ids(3));
        _assertFound(b, _ids(1));
        _assertFound(c, _ids(2));
    }

    function test_cutAroundTheRequest() public {
        for (uint256 i = 0; i < 3; ++i) {
            _makeJuror(i);
        }
        _slashJuror(0, 1);
        _skip(1);
        _slashJuror(1, 1);
        uint256 a = _draw(coord, 1, 1);
        uint256 b = _draw(coord, 2, 1);
        uint256 c = _draw(coord, 3, 1);
        _skip(1);
        _slashJuror(2, 1);
        _word(a, _wordForList(_ids(0, 3), 4));
        _word(b, _wordFor(1, 4));
        _word(c, _wordFor(2, 4));
        _process();
        _assertFound(a, _ids(3));
        _assertFound(b, _ids(1));
        _assertFound(c, _ids(2));
    }

    function test_exclusionAsksTheRequestingModuleWithItsTag() public {
        coordMod.exclude(1, reviewers[0], true);
        courtMod.exclude(2, reviewers[0], true);
        uint256 a = _draw(coord, 1, 1);
        uint256 b = _draw(coord, 2, 1);
        uint256 c = _draw(jury, 1, 1);
        uint256 d = _draw(jury, 2, 1);
        uint256 word = _wordForList(_ids(0, 1), 4);
        for (uint256 i = 0; i < 4; ++i) {
            _word(i, word);
        }
        _process();
        _assertFound(a, _ids(1));
        _assertFound(b, _ids(0));
        _assertFound(c, _ids(0));
        _assertFound(d, _ids(1));
    }

    function test_rejoinedWalletStaysExcluded() public {
        coordMod.exclude(TAG, reviewers[0], true);
        _exit(0);
        _withdraw(0);
        uint256 id = _seat(reviewers[0]);
        _skip(7 days);
        uint256 draw = _draw(coord, TAG, 1);
        // Seat 0 left the list, so there are four places again and one of them is the new seat.
        uint256 place = pool.seat(id).position;
        uint256 other = pool.seat(1).position;
        _word(draw, _wordForList(_ids(place, other), 4));
        _process();
        _assertFound(draw, _ids(1));
    }

    /// @dev Leave and stake again in one second: at no request time are both seats of the wallet good.
    function test_oldAndNewSeatOfOneWallet() public {
        uint256 a = _draw(jury, TAG, 1);
        _exit(0);
        uint256 id = _seat(reviewers[0]);
        uint256 b = _draw(jury, TAG, 1);
        _skip(1);
        uint256 c = _draw(jury, TAG, 1);
        _word(a, _wordFor(0, 4));
        _word(b, _wordForList(_ids(id, 0), 5));
        _word(c, _wordForList(_ids(id, 0, 1), 5));
        _process();
        _assertFound(a, _ids(0));
        _assertFound(b, _ids(0));
        _assertFound(c, _ids(1));
        _skip(7 days - 2);
        uint256 d = _draw(jury, TAG, 1);
        _skip(1);
        uint256 e = _draw(jury, TAG, 1);
        _word(d, _wordForList(_ids(id, 0, 2), 5));
        _word(e, _wordForList(_ids(0, id), 5));
        _process();
        _assertFound(d, _ids(2));
        _assertFound(e, _ids(id));
    }

    // ---------------------------------------------------------------- busy seats

    function test_busySeatFailsAReviewerDraw() public {
        _makeReviewing(0);
        uint256 draw = _draw(coord, TAG, 1);
        _word(draw, _wordForList(_ids(0, 1), 4));
        pool.processDraws(1);
        _assertFailed(draw);
        // The seat keeps the review it already had.
        assertTrue(pool.seat(0).reviewing);
        assertTrue(!pool.seat(1).reviewing);
    }

    function test_busySeatIsFineForTheCourt() public {
        _makeReviewing(0);
        _makeReviewing(1);
        _releaseAs(coord, 1);
        _makeJuror(2);
        uint256 draw = _draw(jury, TAG, 3);
        _word(draw, _wordFor([uint256(0), 1, 2], 4));
        _process();
        _assertFound(draw, _ids(0, 1, 2));
        assertTrue(pool.seat(0).reviewing);
        assertEq(pool.seat(0).duties, 1);
        assertEq(pool.seat(2).duties, 2);
    }

    function test_jurorCanStillReview() public {
        _makeJuror(0);
        _makeReviewing(0);
        assertEq(pool.seat(0).duties, 1);
    }

    function test_firstDrawMakesTheSecondFail() public {
        uint256 a = _draw(coord, 1, 1);
        uint256 b = _draw(coord, 2, 1);
        uint256 word = _wordForList(_ids(3, 1), 4);
        _word(a, word);
        _word(b, word);
        pool.processDraws(2);
        _assertFound(a, _ids(3));
        _assertFailed(b);
        assertTrue(pool.seat(3).reviewing);
    }

    /// @dev Release one second before, in the same second, and after the request.
    function test_freedAroundTheRequest() public {
        for (uint256 i = 0; i < 3; ++i) {
            _makeReviewing(i);
        }
        _releaseAs(coord, 0);
        _skip(1);
        _releaseAs(coord, 1);
        uint256 a = _draw(coord, 1, 1);
        uint256 b = _draw(coord, 2, 1);
        uint256 c = _draw(coord, 3, 1);
        _skip(1);
        _releaseAs(coord, 2);
        _word(a, _wordFor(0, 4));
        _word(b, _wordForList(_ids(1, 3), 4));
        _word(c, _wordForList(_ids(2, 3), 4));
        _process();
        _assertFound(a, _ids(0));
        _assertFailed(b);
        _assertFailed(c);
        assertTrue(!pool.seat(1).reviewing);
        assertTrue(!pool.seat(2).reviewing);
    }

    /// @dev Only a seat that meets every other condition can fail a draw by being busy.
    function test_busyButNotEligibleIsSkipped() public {
        for (uint256 i = 0; i < 3; ++i) {
            _makeReviewing(i);
        }
        coordMod.exclude(5, reviewers[0], true);
        _slashReview(1, 1);
        _exit(2);
        _skip(1);
        uint256 draw = _draw(coord, 5, 1);
        _word(draw, _wordForList(_ids(0, 1, 2, 3), 4));
        pool.processDraws(4);
        _assertFound(draw, _ids(3));
    }

    // ---------------------------------------------------------------- 256 tries

    /// @dev Two good seats for three places: 256 tries, then everybody is let go.
    function test_triesRunOut() public {
        courtMod.exclude(TAG, reviewers[2], true);
        courtMod.exclude(TAG, reviewers[3], true);
        uint256 draw = _draw(jury, TAG, 3);
        uint256 next = _draw(jury, 1, 1);
        _word(draw, _wordForList(_ids(0, 1), 4));
        _word(next, _wordFor(0, 4));
        pool.processDraws(200);
        _assertDraw(draw, IReviewerPool.Status.Waiting, 0, _ids(0, 1));
        assertEq(pool.seat(0).duties, 1);
        pool.processDraws(55);
        _assertDraw(draw, IReviewerPool.Status.Waiting, 0, _ids(0, 1));
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawResolved(draw, IReviewerPool.Status.Failed);
        pool.processDraws(1);
        _assertFailed(draw);
        _assertWaiting(next);
        assertEq(pool.seat(0).duties, 0);
        assertEq(pool.seat(1).duties, 0);
        pool.processDraws(1);
        _assertFound(next, _ids(0));
    }

    /// @dev Finds a word whose first hit on place `place` of `size` is pick number `at`.
    function _firstHitAt(uint256 at, uint256 place, uint256 size) private pure returns (uint256 word) {
        while (true) {
            uint256 i;
            while (i <= at && _pickAt(word, i, size) != place) ++i;
            if (i == at) return word;
            ++word;
        }
    }

    /// @dev 90 seats of which one is good, so that late first hits are common enough to search for.
    function test_lastTryCounts() public {
        _seats(86);
        _skip(7 days);
        for (uint256 i = 0; i < 90; ++i) {
            if (i != 40) courtMod.exclude(TAG, reviewers[i], true);
        }
        uint256 a = _draw(jury, TAG, 1);
        uint256 b = _draw(jury, TAG, 1);
        _word(a, _firstHitAt(255, 40, 90));
        _word(b, _firstHitAt(256, 40, 90));
        pool.processDraws(255);
        _assertWaiting(a);
        pool.processDraws(1);
        _assertFound(a, _ids(40));
        pool.processDraws(1000);
        _assertFailed(b);
        assertEq(pool.seat(40).duties, 1);
    }
}
