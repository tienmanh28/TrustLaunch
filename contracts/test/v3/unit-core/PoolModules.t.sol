// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {PoolTestBase} from "./PoolTestBase.sol";

/// @notice The functions that only the Coordinator or the Court may call: money, slashing and release (spec 5.1).
contract PoolModulesTest is PoolTestBase {
    function setUp() public {
        _setUpPool();
        _seats(4);
        _skip(7 days);
        _give(funder, 1000e6);
        _give(creator, 1000e6);
    }

    function _creditors() private view returns (address[] memory list) {
        list = new address[](1);
        list[0] = stranger;
    }

    function _collect(address module, address from, uint256 amount) private {
        vm.prank(module);
        pool.collect(from, amount);
    }

    function test_constants() public view {
        assertEq(address(pool.TOKEN()), address(token));
        assertEq(pool.COORDINATOR(), coord);
        assertEq(pool.COURT(), jury);
        assertEq(address(pool.i_vrfV2PlusWrapper()), address(wrapper));
        assertEq(pool.SEAT(), 200e6);
        assertEq(pool.RESERVE(), 40e6);
        assertEq(pool.MATURITY(), 7 days);
        assertEq(pool.VRF_TIMEOUT(), 1 days);
        assertEq(pool.DRAW_EXPIRY(), 3 days);
        assertEq(pool.CALLBACK_GAS(), 300_000);
        assertEq(pool.CONFIRMATIONS(), 10);
        assertEq(pool.MAX_TRIES(), 256);
    }

    function test_onlyModules() public {
        bytes4 no = IReviewerPool.OnlyModule.selector;
        _makeReviewing(0);
        _makeJuror(0);
        address[3] memory outsiders = [stranger, reviewers[0], address(wrapper)];
        for (uint256 i = 0; i < 3; ++i) {
            address who = outsiders[i];
            _fails(who, abi.encodeCall(pool.requestDraw, (TAG, 1, who)), no);
            _fails(who, abi.encodeCall(pool.collect, (funder, 1e6)), no);
            _fails(who, abi.encodeCall(pool.pay, (who, 0)), no);
            _fails(who, abi.encodeCall(pool.burn, (0)), no);
            _fails(who, abi.encodeCall(pool.slashReview, (0, 1e6, coord)), no);
            _fails(who, abi.encodeCall(pool.slashJuror, (0, 1e6)), no);
            _fails(who, abi.encodeCall(pool.release, (0)), no);
        }
        // Each slash belongs to one module only, even when the seat has both duties.
        _fails(jury, abi.encodeCall(pool.slashReview, (0, 1e6, jury)), no);
        _fails(coord, abi.encodeCall(pool.slashJuror, (0, 1e6)), no);
        _fails(coord, abi.encodeCall(pool.slashReview, (0, 1e6, stranger)), no);
        _fails(coord, abi.encodeCall(pool.slashReview, (0, 1e6, address(pool))), no);
        assertEq(pool.seat(0).balance, 200e6);
        assertEq(pool.seat(0).reserve, 40e6);
    }

    // ---------------------------------------------------------------- funds

    function test_collect_onlyFromTheGivenWallet() public {
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Collected(coord, funder, 80e6);
        _collect(coord, funder, 80e6);
        _collect(jury, funder, 75e6);
        assertEq(pool.funds(coord), 80e6);
        assertEq(pool.funds(jury), 75e6);
        assertEq(token.balanceOf(funder), 845e6);
        // creator approved the pool too, and must not notice anything.
        assertEq(token.balanceOf(creator), 1000e6);
        _fails(coord, abi.encodeCall(pool.collect, (stranger, 1e6)), MockUSDC.InsufficientAllowance.selector);
        assertEq(pool.funds(coord), 80e6);
        _assertSolvent(4, _creditors());
    }

    function test_payAndBurn() public {
        _collect(coord, funder, 80e6);
        _collect(jury, funder, 75e6);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Credited(stranger, 20e6);
        vm.prank(coord);
        pool.pay(stranger, 20e6);
        assertEq(pool.credit(stranger), 20e6);
        assertEq(pool.funds(coord), 60e6);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Burned(jury, 30e6);
        vm.prank(jury);
        pool.burn(30e6);
        assertEq(pool.funds(jury), 45e6);
        assertEq(token.balanceOf(BURN), 30e6);
        assertEq(pool.funds(coord), 60e6);
        _assertSolvent(4, _creditors());
        // All of it, to the last unit.
        vm.prank(jury);
        pool.pay(stranger, 45e6);
        vm.prank(coord);
        pool.burn(60e6);
        assertEq(pool.funds(jury), 0);
        assertEq(pool.funds(coord), 0);
        _assertSolvent(4, _creditors());
    }

    /// @dev The spec demands enough funds but names no error for it, so only "fails and changes nothing" is checked.
    function test_payAndBurn_oneModuleCannotSpendTheOther() public {
        _collect(coord, funder, 80e6);
        _collect(jury, funder, 75e6);
        bytes[4] memory calls = [
            abi.encodeCall(pool.pay, (stranger, 75e6 + 1)),
            abi.encodeCall(pool.burn, (75e6 + 1)),
            abi.encodeCall(pool.pay, (stranger, type(uint256).max)),
            abi.encodeCall(pool.burn, (type(uint256).max))
        ];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(jury);
            (bool ok,) = address(pool).call(calls[i]);
            assertTrue(!ok);
        }
        assertEq(pool.funds(coord), 80e6);
        assertEq(pool.funds(jury), 75e6);
        assertEq(pool.credit(stranger), 0);
        assertEq(token.balanceOf(BURN), 0);
    }

    // ---------------------------------------------------------------- slashing the 200

    function test_slashReview() public {
        _makeReviewing(0);
        _skip(1 days);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Slashed(0, 40e6);
        vm.prank(coord);
        pool.slashReview(0, 40e6, coord);
        IReviewerPool.Seat memory s = pool.seat(0);
        assertEq(s.balance, 160e6);
        assertEq(s.reserve, 40e6);
        assertEq(s.cutAt, START + 8 days);
        assertTrue(s.reviewing);
        assertEq(pool.funds(coord), 40e6);

        // The second cut goes to the Court and keeps the first time stamp.
        _skip(1 days);
        vm.prank(coord);
        pool.slashReview(0, 160e6, jury);
        s = pool.seat(0);
        assertEq(s.balance, 0);
        assertEq(s.reserve, 40e6);
        assertEq(s.cutAt, START + 8 days);
        assertEq(pool.funds(coord), 40e6);
        assertEq(pool.funds(jury), 160e6);
        _assertSolvent(4, _creditors());
    }

    /// @dev No error is named for this in the spec. The 40 for juries must never pay for a review.
    function test_slashReview_moreThanIsLeft() public {
        _makeReviewing(0);
        vm.prank(coord);
        (bool ok,) = address(pool).call(abi.encodeCall(pool.slashReview, (0, 200e6 + 1, coord)));
        assertTrue(!ok);
        assertEq(pool.seat(0).balance, 200e6);
        assertEq(pool.seat(0).reserve, 40e6);
        assertEq(pool.funds(coord), 0);
    }

    function test_guards_needTheMatchingDuty() public {
        bytes4 no = IReviewerPool.NothingToDo.selector;
        _fails(coord, abi.encodeCall(pool.slashReview, (0, 1e6, coord)), no);
        _fails(coord, abi.encodeCall(pool.release, (0)), no);
        _fails(jury, abi.encodeCall(pool.slashJuror, (0, 1e6)), no);
        _fails(jury, abi.encodeCall(pool.release, (0)), no);
        _makeJuror(0);
        _fails(coord, abi.encodeCall(pool.slashReview, (0, 1e6, coord)), no);
        _fails(coord, abi.encodeCall(pool.release, (0)), no);
        _makeReviewing(1);
        _fails(jury, abi.encodeCall(pool.slashJuror, (1, 1e6)), no);
        _fails(jury, abi.encodeCall(pool.release, (1)), no);
        assertEq(pool.seat(0).duties, 1);
        assertTrue(pool.seat(1).reviewing);
    }

    // ---------------------------------------------------------------- slashing the 40

    function test_slashJuror_untilTheReserveIsEmpty() public {
        _makeJuror(0);
        _makeJuror(0);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Slashed(0, 20e6);
        assertEq(_slashJuror(0, 20e6), 20e6);
        _skip(5);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Slashed(0, 20e6);
        assertEq(_slashJuror(0, 40e6), 20e6);
        assertEq(_slashJuror(0, 40e6), 0);
        IReviewerPool.Seat memory s = pool.seat(0);
        assertEq(s.reserve, 0);
        assertEq(s.balance, 200e6);
        assertEq(s.cutAt, START + 7 days);
        assertEq(s.duties, 2);
        assertEq(pool.funds(jury), 40e6);
        _assertSolvent(4, _creditors());
    }

    function test_slashJuror_nothingTakenIsNoCut() public {
        _makeJuror(0);
        assertEq(_slashJuror(0, 0), 0);
        assertEq(pool.seat(0).cutAt, 0);
    }

    function testFuzz_slashJuror_anyReserve(uint96 first, uint96 second) public {
        first = uint96(bound(first, 0, 40e6));
        second = uint96(bound(second, 0, 100e6));
        _makeJuror(2);
        assertEq(_slashJuror(2, first), first);
        uint256 left = 40e6 - uint256(first);
        assertEq(pool.seat(2).reserve, left);
        _skip(1 hours);
        uint256 taken = second < left ? second : left;
        assertEq(_slashJuror(2, second), taken);
        IReviewerPool.Seat memory s = pool.seat(2);
        assertEq(s.reserve, left - taken);
        assertEq(s.balance, 200e6);
        assertEq(s.cutAt, first != 0 ? START + 7 days : taken != 0 ? START + 7 days + 1 hours : 0);
        assertEq(pool.funds(jury), uint256(first) + taken);
        _assertSolvent(4, _creditors());
    }

    // ---------------------------------------------------------------- release

    function test_release() public {
        _makeReviewing(0);
        _makeJuror(0);
        _makeJuror(0);
        _skip(2 days);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Released(0, jury);
        _releaseAs(jury, 0);
        assertEq(pool.seat(0).duties, 1);
        assertTrue(pool.seat(0).reviewing);
        // Only the end of a review leaves a time stamp.
        assertEq(pool.seat(0).freedAt, 0);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.Released(0, coord);
        _releaseAs(coord, 0);
        assertEq(pool.seat(0).duties, 1);
        assertTrue(!pool.seat(0).reviewing);
        assertEq(pool.seat(0).freedAt, START + 9 days);
        _releaseAs(jury, 0);
        assertEq(pool.seat(0).duties, 0);
        assertEq(pool.seat(0).freedAt, START + 9 days);
        _fails(coord, abi.encodeCall(pool.release, (0)), IReviewerPool.NothingToDo.selector);
        _fails(jury, abi.encodeCall(pool.release, (0)), IReviewerPool.NothingToDo.selector);
    }
}
