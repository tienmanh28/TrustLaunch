// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {OddToken, Reenterer} from "./OddTokens.sol";
import {PoolTestBase} from "./PoolTestBase.sol";

/// @notice stake, topUp, requestExit, withdrawSeat, prune and claim (spec 5.1), alone and against the queue.
contract PoolSeatsTest is PoolTestBase {
    function setUp() public {
        _setUpPool();
        _seats(4);
        _skip(7 days);
    }

    function _creditors() private view returns (address[] memory list) {
        list = new address[](2);
        (list[0], list[1]) = (reviewers[0], stranger);
    }

    // ---------------------------------------------------------------- stake

    function test_stake() public {
        address ann = address(0xA11);
        _give(ann, 300e6);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Staked(ann, 4);
        vm.prank(ann);
        assertEq(pool.stake(), 4);
        IReviewerPool.Seat memory s = pool.seat(4);
        assertEq(s.owner, ann);
        assertEq(s.maturesAt, START + 14 days);
        assertEq(s.position, 4);
        assertEq(s.balance, 200e6);
        assertEq(s.reserve, 40e6);
        assertEq(s.duties, 0);
        assertTrue(!s.reviewing);
        assertEq(s.exitAt, 0);
        assertEq(s.freedAt, 0);
        assertEq(s.cutAt, 0);
        assertEq(pool.seatOwner(4), ann);
        assertEq(pool.walletCount(), 5);
        assertEq(pool.liveSeats(), 5);
        assertEq(token.balanceOf(ann), 60e6);
        assertEq(token.balanceOf(address(pool)), 1200e6);
        (bool found, uint256 id) = pool.activeSeat(ann);
        assertTrue(found);
        assertEq(id, 4);
        (found,) = pool.activeSeat(stranger);
        assertTrue(!found);
    }

    function test_stake_secondSeatOfOneWallet() public {
        _give(reviewers[0], 480e6);
        _fails(reviewers[0], abi.encodeCall(pool.stake, ()), IReviewerPool.AlreadySeated.selector);
        // Seat 0 is a real seat number: the check must not take it for "no seat".
        (bool found, uint256 id) = pool.activeSeat(reviewers[0]);
        assertTrue(found);
        assertEq(id, 0);

        _exit(0);
        (found,) = pool.activeSeat(reviewers[0]);
        assertTrue(!found);
        vm.prank(reviewers[0]);
        assertEq(pool.stake(), 4);
        _fails(reviewers[0], abi.encodeCall(pool.stake, ()), IReviewerPool.AlreadySeated.selector);
        (found, id) = pool.activeSeat(reviewers[0]);
        assertTrue(found);
        assertEq(id, 4);
        assertEq(pool.walletCount(), 4);
        // Leaving the old seat for good does not disturb the new one.
        _withdraw(0);
        (found, id) = pool.activeSeat(reviewers[0]);
        assertTrue(found);
        assertEq(id, 4);
        assertEq(pool.seatOwner(0), reviewers[0]);
        assertEq(pool.walletCount(), 4);
    }

    function test_stake_withoutMoneyOrApproval() public {
        address ann = address(0xA11);
        _fails(ann, abi.encodeCall(pool.stake, ()), MockUSDC.InsufficientAllowance.selector);
        _give(ann, 240e6 - 1);
        _fails(ann, abi.encodeCall(pool.stake, ()), MockUSDC.InsufficientBalance.selector);
        assertEq(pool.walletCount(), 4);
        assertEq(pool.liveSeats(), 4);
    }

    // ---------------------------------------------------------------- requestExit

    function test_requestExit() public {
        vmx.expectEmit(address(pool));
        emit IReviewerPool.ExitRequested(1);
        vm.prank(reviewers[1]);
        pool.requestExit(1);
        assertEq(pool.seat(1).exitAt, START + 7 days);
        assertEq(pool.walletCount(), 3);
        // Leaving only marks the seat; it stays in the list until someone removes it.
        assertEq(pool.liveSeats(), 4);
        assertEq(pool.seat(1).balance, 200e6);
        _fails(reviewers[1], abi.encodeCall(pool.requestExit, (1)), IReviewerPool.Exiting.selector);
        assertEq(pool.walletCount(), 3);
        _fails(stranger, abi.encodeCall(pool.requestExit, (0)), IReviewerPool.NotSeatOwner.selector);
        _fails(reviewers[1], abi.encodeCall(pool.requestExit, (0)), IReviewerPool.NotSeatOwner.selector);
    }

    function test_requestExit_whileBusy() public {
        _makeReviewing(0);
        _makeJuror(1);
        _exit(0);
        _exit(1);
        assertTrue(pool.seat(0).reviewing);
        assertEq(pool.seat(1).duties, 1);
        assertEq(pool.walletCount(), 2);
    }

    // ---------------------------------------------------------------- withdrawSeat

    function test_withdrawSeat() public {
        _fails(reviewers[1], abi.encodeCall(pool.withdrawSeat, (1)), IReviewerPool.NotExiting.selector);
        _exit(1);
        _fails(stranger, abi.encodeCall(pool.withdrawSeat, (1)), IReviewerPool.NotSeatOwner.selector);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Withdrawn(1, 240e6);
        vm.prank(reviewers[1]);
        pool.withdrawSeat(1);
        assertEq(token.balanceOf(reviewers[1]), 240e6);
        IReviewerPool.Seat memory s = pool.seat(1);
        assertEq(s.owner, reviewers[1]);
        assertEq(s.balance, 0);
        assertEq(s.reserve, 0);
        assertEq(s.position, GONE);
        assertEq(pool.liveSeats(), 3);
        // The other three still fill places 0 to 2.
        assertEq(_live(4).length, 3);
        _fails(reviewers[1], abi.encodeCall(pool.withdrawSeat, (1)), IReviewerPool.NothingToDo.selector);
        _assertSolvent(4, _creditors());
    }

    /// @dev M-1: a deposit stays 7 days, so nobody can cycle one deposit through many dead seats.
    function test_withdrawSeat_needsSevenDaysAfterTheStake() public {
        uint256 id = _seat(stranger);
        uint256 staked = _now();
        _exit(id);
        bytes memory data = abi.encodeCall(pool.withdrawSeat, (id));
        _fails(stranger, data, IReviewerPool.TooEarly.selector);
        vm.warp(staked + 7 days - 1);
        _fails(stranger, data, IReviewerPool.TooEarly.selector);
        vm.warp(staked + 7 days);
        _withdraw(id);
        assertEq(token.balanceOf(stranger), 240e6);
        assertEq(pool.liveSeats(), 4);
        _assertSolvent(5, _creditors());
    }

    function test_withdrawSeat_needsSevenDaysAfterTheTopUp() public {
        _makeReviewing(0);
        _slashReview(0, 200e6);
        _releaseAs(coord, 0);
        _skip(1);
        _topUp(0);
        uint256 filled = _now();
        uint256 before = token.balanceOf(reviewers[0]);
        _exit(0);
        vm.warp(filled + 7 days - 1);
        _fails(reviewers[0], abi.encodeCall(pool.withdrawSeat, (0)), IReviewerPool.TooEarly.selector);
        vm.warp(filled + 7 days);
        _withdraw(0);
        assertEq(token.balanceOf(reviewers[0]) - before, 240e6);
        _assertSolvent(4, _creditors());
    }

    function test_withdrawSeat_lastPlaceAndOnlySeat() public {
        _exit(3);
        _withdraw(3);
        assertEq(_live(4).length, 3);
        for (uint256 i = 0; i < 3; ++i) {
            _exit(i);
            _withdraw(i);
        }
        assertEq(pool.liveSeats(), 0);
        assertEq(pool.walletCount(), 0);
        assertEq(token.balanceOf(address(pool)), 0);
    }

    function test_withdrawSeat_whileBusy() public {
        _makeReviewing(0);
        _makeJuror(1);
        _exit(0);
        _exit(1);
        _fails(reviewers[0], abi.encodeCall(pool.withdrawSeat, (0)), IReviewerPool.SeatBusy.selector);
        _fails(reviewers[1], abi.encodeCall(pool.withdrawSeat, (1)), IReviewerPool.SeatBusy.selector);
        _slashReview(0, 40e6);
        assertEq(_slashJuror(1, 20e6), 20e6);
        _releaseAs(coord, 0);
        _releaseAs(jury, 1);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Withdrawn(0, 200e6);
        vm.prank(reviewers[0]);
        pool.withdrawSeat(0);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Withdrawn(1, 220e6);
        vm.prank(reviewers[1]);
        pool.withdrawSeat(1);
        assertEq(token.balanceOf(reviewers[0]), 200e6);
        assertEq(token.balanceOf(reviewers[1]), 220e6);
        _assertSolvent(4, _creditors());
    }

    function test_withdrawSeat_waitsForDrawsUpToTheExit() public {
        _draw(coord, TAG, 1);
        // Same second as the request: exitAt == requestedAt still counts for the draw.
        _exit(0);
        _skip(1);
        _exit(1);
        _fails(reviewers[0], abi.encodeCall(pool.withdrawSeat, (0)), IReviewerPool.Pending.selector);
        _fails(reviewers[1], abi.encodeCall(pool.withdrawSeat, (1)), IReviewerPool.Pending.selector);
        _word(0, _wordFor(2, 4));
        _process();
        _withdraw(0);
        _withdraw(1);
        assertEq(pool.liveSeats(), 2);
    }

    function test_withdrawSeat_ignoresLaterDraws() public {
        _exit(0);
        _skip(1);
        _draw(coord, TAG, 1);
        _withdraw(0);
        assertEq(token.balanceOf(reviewers[0]), 240e6);
        // The waiting draw has a frozen list, so the empty seat has to keep its place for now.
        assertEq(pool.liveSeats(), 4);
        assertEq(pool.seat(0).position, 0);
        _fails(stranger, abi.encodeCall(pool.prune, (0)), IReviewerPool.Pending.selector);
        // Even if the word points at it, it is not picked.
        _word(0, _wordForList(_ids(0, 3), 4));
        _process();
        _assertFound(0, _ids(3));
        vm.prank(stranger);
        pool.prune(0);
        assertEq(pool.seat(0).position, GONE);
        assertEq(_live(4).length, 3);
    }

    function test_withdrawSeat_onlyTheOldestWaitingDrawCounts() public {
        _draw(coord, 1, 1);
        _skip(10);
        _exit(0);
        _skip(1);
        _draw(coord, 2, 1);
        _word(0, _wordFor(1, 4));
        _word(1, _wordFor(2, 4));
        pool.processDraws(1);
        assertEq(pool.head(), 1);
        _withdraw(0);
        assertEq(pool.seat(0).position, 0);
    }

    function test_withdrawSeat_afterPrune() public {
        _exit(2);
        pool.prune(2);
        assertEq(pool.liveSeats(), 3);
        _withdraw(2);
        assertEq(pool.liveSeats(), 3);
        assertEq(_live(4).length, 3);
        assertEq(token.balanceOf(reviewers[2]), 240e6);
    }

    function test_withdrawSeat_nothingLeft() public {
        _makeReviewing(0);
        _makeJuror(0);
        _slashReview(0, 200e6);
        _slashJuror(0, 40e6);
        _releaseAs(coord, 0);
        _releaseAs(jury, 0);
        _exit(0);
        _fails(reviewers[0], abi.encodeCall(pool.withdrawSeat, (0)), IReviewerPool.NothingToDo.selector);
        pool.prune(0);
        assertEq(pool.liveSeats(), 3);
    }

    // ---------------------------------------------------------------- prune

    function test_prune() public {
        _fails(stranger, abi.encodeCall(pool.prune, (1)), IReviewerPool.NothingToDo.selector);
        _exit(1);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Pruned(1);
        vm.prank(stranger);
        pool.prune(1);
        assertEq(pool.seat(1).position, GONE);
        assertEq(pool.seat(1).balance, 200e6);
        assertEq(pool.seat(1).reserve, 40e6);
        assertEq(_live(4).length, 3);
        _fails(stranger, abi.encodeCall(pool.prune, (1)), IReviewerPool.NothingToDo.selector);
    }

    function test_prune_busySlashedSeatKeepsItsDuties() public {
        _makeReviewing(0);
        _makeJuror(0);
        _slashJuror(0, 5e6);
        pool.prune(0);
        IReviewerPool.Seat memory s = pool.seat(0);
        assertTrue(s.reviewing);
        assertEq(s.duties, 1);
        assertEq(s.balance, 200e6);
        assertEq(s.reserve, 35e6);
        assertEq(s.position, GONE);
        // Pruning is no exit: the wallet still counts and still has its seat.
        assertEq(pool.walletCount(), 4);
        _releaseAs(coord, 0);
        _releaseAs(jury, 0);
    }

    function test_prune_waitsForTheWholeQueue() public {
        _exit(1);
        _skip(1 days);
        _draw(jury, TAG, 1);
        _fails(stranger, abi.encodeCall(pool.prune, (1)), IReviewerPool.Pending.selector);
        _skip(1 days + 1);
        _process();
        pool.prune(1);
        assertEq(pool.liveSeats(), 3);
    }

    // ---------------------------------------------------------------- topUp

    function test_topUp_bothParts() public {
        _makeReviewing(0);
        _makeJuror(0);
        _slashReview(0, 40e6);
        _slashJuror(0, 20e6);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.SeatBusy.selector);
        _releaseAs(coord, 0);
        // Still on a jury.
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.SeatBusy.selector);
        _releaseAs(jury, 0);
        _skip(3 days);
        _give(reviewers[0], 100e6);
        _fails(stranger, abi.encodeCall(pool.topUp, (0)), IReviewerPool.NotSeatOwner.selector);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.ToppedUp(0, 60e6);
        vm.prank(reviewers[0]);
        pool.topUp(0);
        IReviewerPool.Seat memory s = pool.seat(0);
        assertEq(s.balance, 200e6);
        assertEq(s.reserve, 40e6);
        assertEq(s.cutAt, 0);
        assertEq(s.maturesAt, START + 17 days);
        assertEq(s.position, 0);
        assertEq(token.balanceOf(reviewers[0]), 40e6);
        assertEq(pool.liveSeats(), 4);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.NothingToDo.selector);
        _assertSolvent(4, _creditors());
    }

    function test_topUp_reviewingSeat() public {
        _makeReviewing(0);
        _slashReview(0, 40e6);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.SeatBusy.selector);
    }

    function test_topUp_wholeSeat() public {
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.NothingToDo.selector);
        assertEq(pool.seat(0).maturesAt, START + 7 days);
    }

    function test_topUp_leavingSeat() public {
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        _exit(0);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.Exiting.selector);
    }

    function test_topUp_prunedSeatComesBackAtTheEnd() public {
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        pool.prune(0);
        _topUp(0);
        assertEq(pool.seat(0).position, 3);
        assertEq(_live(4).length, 4);
    }

    function test_topUp_waitsForDrawsUpToTheCut() public {
        _makeJuror(0);
        _skip(1);
        uint256 draw = _draw(coord, TAG, 1);
        // Slashed in the second of the request: the draw can still pick this seat.
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        _give(reviewers[0], 20e6);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), IReviewerPool.Pending.selector);
        _word(draw, _wordFor(1, 4));
        _process();
        vm.prank(reviewers[0]);
        pool.topUp(0);
        assertEq(pool.seat(0).cutAt, 0);
    }

    function test_topUp_doesNotWaitForLaterDraws() public {
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        _skip(1);
        uint256 draw = _draw(coord, TAG, 1);
        _topUp(0);
        assertEq(pool.seat(0).cutAt, 0);
        assertEq(pool.seat(0).position, 0);
        // The cut mark is gone, but the new waiting time keeps the seat out of the draw that was already waiting.
        _word(draw, _wordForList(_ids(0, 2), 4));
        _process();
        _assertFound(draw, _ids(2));
    }

    function test_topUp_withoutMoney() public {
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        _fails(reviewers[0], abi.encodeCall(pool.topUp, (0)), MockUSDC.InsufficientBalance.selector);
        assertEq(pool.seat(0).reserve, 20e6);
    }

    // ---------------------------------------------------------------- claim

    function test_claim() public {
        _fails(stranger, abi.encodeCall(pool.claim, ()), IReviewerPool.NothingToDo.selector);
        _give(funder, 100e6);
        vm.prank(coord);
        pool.collect(funder, 100e6);
        vm.prank(coord);
        pool.pay(stranger, 30e6);
        vm.prank(coord);
        pool.pay(stranger, 5e6);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Claimed(stranger, 35e6);
        vm.prank(stranger);
        pool.claim();
        assertEq(token.balanceOf(stranger), 35e6);
        assertEq(pool.credit(stranger), 0);
        assertEq(pool.funds(coord), 65e6);
        _fails(stranger, abi.encodeCall(pool.claim, ()), IReviewerPool.NothingToDo.selector);
        _assertSolvent(4, _creditors());
    }
}

/// @notice The same functions with a token that moves the wrong amount or calls back.
contract PoolOddTokenTest is PoolTestBase {
    OddToken private odd;
    Reenterer private thief;

    function setUp() public {
        vm.warp(START);
        odd = new OddToken();
        _setUpModules(IERC20(address(odd)));
        thief = new Reenterer();
        odd.mint(address(thief), 1000e6);
        thief.exec(address(odd), abi.encodeCall(odd.approve, (address(pool), type(uint256).max)));
    }

    function _pool(bytes memory data) private {
        thief.exec(address(pool), data);
    }

    function _inexact(bytes memory data) private {
        int256[2] memory skews = [int256(-1), int256(1)];
        for (uint256 i = 0; i < 2; ++i) {
            odd.setSkew(skews[i]);
            _fails(address(thief), data, IReviewerPool.Inexact.selector);
        }
        odd.setSkew(0);
    }

    /// @dev The outer call must work, and the same call from inside it must be stopped by the guard.
    function _guarded(bytes memory outer, bytes memory inner) private {
        odd.setHook(address(thief));
        thief.prepare(address(pool), inner);
        _pool(outer);
        assertTrue(thief.called());
        assertTrue(!thief.succeeded());
        assertRevertReason(
            thief.answer(), abi.encodeWithSelector(ReentrancyGuard.ReentrancyGuardReentrantCall.selector)
        );
    }

    /// @dev Leaves seat 0 of the thief free, 20 short, and ready for topUp.
    function _cutSeat() private {
        _pool(abi.encodeCall(pool.stake, ()));
        _skip(7 days);
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
    }

    function test_inexact() public {
        _inexact(abi.encodeCall(pool.stake, ()));
        assertEq(pool.liveSeats(), 0);
        _cutSeat();
        _inexact(abi.encodeCall(pool.topUp, (0)));
        assertEq(pool.seat(0).reserve, 20e6);
        odd.setSkew(-1);
        _fails(coord, abi.encodeCall(pool.collect, (address(thief), 10e6)), IReviewerPool.Inexact.selector);
        odd.setSkew(1);
        _fails(coord, abi.encodeCall(pool.collect, (address(thief), 10e6)), IReviewerPool.Inexact.selector);
        assertEq(pool.funds(coord), 0);
    }

    function test_reentry() public {
        bytes memory stake = abi.encodeCall(pool.stake, ());
        bytes memory claim = abi.encodeCall(pool.claim, ());
        bytes memory process = abi.encodeCall(pool.processDraws, (1));
        uint256 saved = vmx.snapshotState();
        _guarded(stake, stake);
        assertEq(pool.liveSeats(), 1);
        vmx.revertToState(saved);
        _guarded(stake, process);

        _skip(7 days);
        _makeJuror(0);
        _slashJuror(0, 20e6);
        _releaseAs(jury, 0);
        _guarded(abi.encodeCall(pool.topUp, (0)), abi.encodeCall(pool.topUp, (0)));
        assertEq(odd.balanceOf(address(thief)), 740e6);

        _pool(abi.encodeCall(pool.requestExit, (0)));
        _skip(7 days);
        _guarded(abi.encodeCall(pool.withdrawSeat, (0)), abi.encodeCall(pool.withdrawSeat, (0)));
        assertEq(odd.balanceOf(address(thief)), 980e6);

        vm.prank(jury);
        pool.pay(address(thief), 20e6);
        _guarded(claim, claim);
        assertEq(odd.balanceOf(address(thief)), 1000e6);
        assertEq(odd.balanceOf(address(pool)), 0);
    }
}
