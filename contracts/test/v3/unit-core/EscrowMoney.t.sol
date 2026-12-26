// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {EscrowTestBase} from "./EscrowTestBase.sol";
import {OddToken, Reenterer} from "./OddTokens.sol";

/// @notice contribute, withdraw and refund: who gets how much, to the last unit (spec 5.2, 2.5, I1, I6).
contract EscrowMoneyTest is EscrowTestBase {
    address private constant ANN = address(0xF0002);
    address private constant BOB = address(0xF0003);

    function setUp() public {
        _setUpToken();
        _open(_amounts(100 * UNIT, 200 * UNIT));
    }

    function _expectContributed(address who, uint256 amount) private {
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.Contributed(who, amount);
    }

    function _refund(address who) private returns (uint256 paid) {
        uint256 before = token.balanceOf(who);
        vm.prank(who);
        escrow.refund();
        paid = token.balanceOf(who) - before;
    }

    // ---------------------------------------------------------------- contribute

    function test_contribute_partThenRest() public {
        _wallet(funder, 200e6);
        _expectContributed(funder, 120e6);
        vm.prank(funder);
        escrow.contribute(120e6);
        assertEq(escrow.contributionOf(funder), 120e6);
        assertEq(escrow.raised(), 120e6);
        assertEq(token.balanceOf(address(escrow)), 120e6);
        _assertState(IMilestoneEscrow.ProjectState.Funding);
        vm.prank(funder);
        escrow.contribute(30e6);
        assertEq(escrow.contributionOf(funder), 150e6);
        assertEq(token.balanceOf(funder), 50e6);

        // Ann offers more than what is missing: only the missing 150 are taken and the project starts.
        _wallet(ANN, 1000e6);
        _skip(9 days);
        _expectContributed(ANN, 150e6);
        _expectState(IMilestoneEscrow.ProjectState.Active);
        vm.prank(ANN);
        escrow.contribute(1000e6);
        assertEq(token.balanceOf(ANN), 850e6);
        assertEq(escrow.contributionOf(ANN), 150e6);
        assertEq(escrow.raised(), 300e6);
        assertEq(token.balanceOf(address(escrow)), 300e6);
        _assertPlace(IMilestoneEscrow.ProjectState.Active, IMilestoneEscrow.Stage.Working);
        _assertCounts(0, 0, 0);
        assertEq(escrow.workDeadline(), START + 39 days);
    }

    function test_contribute_atTheDeadlineAndOneSecondLater() public {
        _wallet(funder, 300e6);
        vm.warp(START + 30 days);
        vm.prank(funder);
        escrow.contribute(1e6);
        _skip(1);
        vm.prank(funder);
        vm.expectRevert(IMilestoneEscrow.TooLate.selector);
        escrow.contribute(299e6);
        assertEq(escrow.raised(), 1e6);
    }

    function test_contribute_hugeAmountTakesOnlyTheGoal() public {
        _wallet(funder, 400e6);
        vm.prank(funder);
        escrow.contribute(type(uint256).max);
        assertEq(escrow.raised(), 300e6);
        assertEq(token.balanceOf(funder), 100e6);
    }

    function test_contribute_zero() public {
        vm.prank(funder);
        vm.expectRevert(IMilestoneEscrow.NothingToDo.selector);
        escrow.contribute(0);
    }

    function test_contribute_creatorCannot() public {
        _wallet(creator, 300e6);
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.Unauthorized.selector);
        escrow.contribute(100e6);
        assertEq(escrow.raised(), 0);
    }

    function test_contribute_withoutApprovalCountsNothing() public {
        token.transfer(ANN, 100e6);
        vm.prank(ANN);
        vm.expectRevert(MockUSDC.InsufficientAllowance.selector);
        escrow.contribute(100e6);
        assertEq(escrow.raised(), 0);
        assertEq(escrow.contributionOf(ANN), 0);
    }

    // ---------------------------------------------------------------- withdraw

    function test_withdraw() public {
        _pay(funder, 300e6);
        _release();
        vm.prank(stranger);
        vm.expectRevert(IMilestoneEscrow.Unauthorized.selector);
        escrow.withdraw();
        vm.prank(COORD);
        vm.expectRevert(IMilestoneEscrow.Unauthorized.selector);
        escrow.withdraw();

        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.Withdrawn(100e6);
        vm.prank(creator);
        escrow.withdraw();
        assertEq(token.balanceOf(creator), 100e6);
        assertEq(token.balanceOf(address(escrow)), 200e6);
        assertEq(escrow.creatorCredit(), 0);
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.NothingToDo.selector);
        escrow.withdraw();

        _release();
        vm.prank(creator);
        escrow.withdraw();
        assertEq(token.balanceOf(creator), 300e6);
        assertEq(token.balanceOf(address(escrow)), 0);
        _assertState(IMilestoneEscrow.ProjectState.Completed);
    }

    function test_withdraw_bothMilestonesAtOnce() public {
        _pay(funder, 300e6);
        _release();
        _release();
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.Withdrawn(300e6);
        vm.prank(creator);
        escrow.withdraw();
        assertEq(token.balanceOf(creator), 300e6);
    }

    // ---------------------------------------------------------------- refund

    function test_refund_afterFailedFunding() public {
        _pay(funder, 70e6);
        _pay(ANN, 30e6 + 1);
        vm.warp(START + 30 days + 1);
        _expectState(IMilestoneEscrow.ProjectState.Refundable);
        vm.prank(stranger);
        escrow.expire();
        assertEq(escrow.refundPool(), 100e6 + 1);
        vmx.expectEmit(address(escrow));
        emit IMilestoneEscrow.Refunded(ANN, 30e6 + 1);
        assertEq(_refund(ANN), 30e6 + 1);
        assertEq(escrow.refundPool(), 70e6);
        assertEq(_refund(funder), 70e6);
        assertEq(escrow.refundPool(), 0);
        assertEq(token.balanceOf(address(escrow)), 0);
    }

    function test_refund_projectNobodyFunded() public {
        vm.warp(START + 30 days + 1);
        escrow.expire();
        _assertState(IMilestoneEscrow.ProjectState.Refundable);
        assertEq(escrow.refundPool(), 0);
        vm.prank(funder);
        vm.expectRevert(IMilestoneEscrow.NothingToDo.selector);
        escrow.refund();
    }

    function test_refund_twiceAndByOthers() public {
        _pay(funder, 200e6);
        _pay(ANN, 100e6);
        vm.warp(START + 30 days + 1);
        escrow.expire();
        _refund(funder);
        address[3] memory none = [funder, stranger, creator];
        for (uint256 i = 0; i < 3; ++i) {
            vm.prank(none[i]);
            vm.expectRevert(IMilestoneEscrow.NothingToDo.selector);
            escrow.refund();
        }
        assertEq(token.balanceOf(address(escrow)), 100e6);
    }

    /// @dev Hand calculation. 100, 100, 100 (each a third) share 200 units of money after 100 were released:
    /// first floor(200e6 / 3) = 66_666_666, then floor(133_333_334 / 2) = 66_666_667, and the last takes the rest.
    function test_refund_roundingGoesToTheLast() public {
        _pay(funder, 100e6);
        _pay(ANN, 100e6);
        _pay(BOB, 100e6);
        _release();
        vm.warp(escrow.workDeadline() + 1);
        _expectState(IMilestoneEscrow.ProjectState.Refundable);
        escrow.expire();
        assertEq(escrow.refundPool(), 200e6);
        assertEq(escrow.creatorCredit(), 100e6);
        assertEq(_refund(BOB), 66_666_666);
        assertEq(_refund(funder), 66_666_667);
        assertEq(_refund(ANN), 66_666_667);
        assertEq(escrow.refundPool(), 0);
        // What is left is exactly the creator's released milestone, and it can still be taken.
        assertEq(token.balanceOf(address(escrow)), 100e6);
        vm.prank(creator);
        escrow.withdraw();
        assertEq(token.balanceOf(address(escrow)), 0);
    }

    function test_refund_afterStrikesInTheSecondMilestone() public {
        _pay(funder, 300e6);
        _release();
        vm.prank(creator);
        escrow.withdraw();
        _strike();
        _strike();
        _strike();
        // raised minus released, no matter whether the creator already took the released part.
        assertEq(escrow.refundPool(), 200e6);
        assertEq(_refund(funder), 200e6);
        assertEq(token.balanceOf(address(escrow)), 0);
    }

    /// @dev Shares are cut from the remaining pool, in any order, with any release before.
    function testFuzz_refundShares(uint256[4] memory parts, uint256 order, bool released) public {
        address[4] memory who = [funder, ANN, BOB, address(0xF0004)];
        uint256[4] memory share;
        uint256 left = 300e6;
        for (uint256 i = 0; i < 4; ++i) {
            // At least 3 units each: after a release a unit of share is worth 2/3 of a unit, so 1 or 2 units could be
            // worth nothing. That corner has its own test below.
            share[i] = i == 3 ? left : bound(parts[i], 3, left - 3 * (3 - i));
            left -= share[i];
            _pay(who[i], share[i]);
        }
        _assertState(IMilestoneEscrow.ProjectState.Active);
        if (released) _release();
        vm.warp(escrow.workDeadline() + 1);
        escrow.expire();
        uint256 poolLeft = released ? 200e6 : 300e6;
        uint256 sharesLeft = 300e6;
        assertEq(escrow.refundPool(), poolLeft);
        for (uint256 turn = 4; turn > 0; --turn) {
            uint256 pick = order % turn;
            order /= 4;
            uint256 expected = poolLeft * share[pick] / sharesLeft;
            assertTrue(expected != 0);
            assertEq(_refund(who[pick]), expected);
            // Never more than given.
            assertTrue(expected <= share[pick]);
            poolLeft -= expected;
            sharesLeft -= share[pick];
            assertEq(escrow.refundPool(), poolLeft);
            (who[pick], share[pick]) = (who[turn - 1], share[turn - 1]);
        }
        assertEq(poolLeft, 0);
        assertEq(token.balanceOf(address(escrow)), released ? 100e6 : 0);
    }

    /// @dev One unit out of 300e6 is worth less than one unit after a release. Whatever happens to that wallet,
    /// the big funder must still get everything that is left and the pool must end at zero.
    function test_refund_shareWorthLessThanOneUnit() public {
        _pay(ANN, 1);
        _pay(funder, 300e6 - 1);
        _release();
        vm.warp(escrow.workDeadline() + 1);
        escrow.expire();
        uint256 before = token.balanceOf(ANN);
        vm.prank(ANN);
        (bool ok, bytes memory answer) = address(escrow).call(abi.encodeCall(escrow.refund, ()));
        if (!ok) assertRevertReason(answer, abi.encodeWithSelector(IMilestoneEscrow.NothingToDo.selector));
        assertEq(token.balanceOf(ANN), before);
        uint256 got = _refund(funder);
        // If Ann's worthless share is still counted, one unit stays behind for her, the last one.
        assertEq(got + escrow.refundPool(), 200e6);
        if (ok) assertEq(got, 200e6);
        else assertEq(_refund(ANN), 200e6 - got);
        assertEq(escrow.refundPool(), 0);
        assertEq(token.balanceOf(address(escrow)), 100e6);
    }

    // ---------------------------------------------------------------- tokens sent without contribute

    function test_donation_changesNoAccount() public {
        token.transfer(address(escrow), 1000e6);
        assertEq(escrow.raised(), 0);
        _assertState(IMilestoneEscrow.ProjectState.Funding);
        _pay(funder, 200e6);
        _pay(ANN, 100e6);
        token.transfer(address(escrow), 7e6);
        _release();
        assertEq(escrow.creatorCredit(), 100e6);
        vm.prank(creator);
        escrow.withdraw();
        assertEq(token.balanceOf(creator), 100e6);
        vm.warp(escrow.workDeadline() + 1);
        escrow.expire();
        assertEq(escrow.refundPool(), 200e6);
        assertEq(_refund(funder), 133_333_333);
        assertEq(_refund(ANN), 66_666_667);
        assertEq(token.balanceOf(address(escrow)), 1007e6);
    }

    function test_donation_whenFundingFails() public {
        _pay(funder, 50e6);
        token.transfer(address(escrow), 5e6);
        vm.warp(START + 30 days + 1);
        escrow.expire();
        assertEq(escrow.refundPool(), 50e6);
        assertEq(_refund(funder), 50e6);
        assertEq(token.balanceOf(address(escrow)), 5e6);
    }

    // ---------------------------------------------------------------- tokens that misbehave

    function _openOdd() private returns (OddToken odd) {
        odd = new OddToken();
        escrow = new MilestoneEscrow(
            creator, COORD, IERC20(address(odd)), uint64(START + 30 days), _terms(_amounts(100e6, 200e6))
        );
    }

    function test_contribute_inexactToken() public {
        OddToken odd = _openOdd();
        odd.mint(funder, 400e6);
        vm.prank(funder);
        odd.approve(address(escrow), type(uint256).max);
        int256[2] memory skews = [int256(-1), int256(1)];
        for (uint256 i = 0; i < 2; ++i) {
            odd.setSkew(skews[i]);
            vm.prank(funder);
            vm.expectRevert(IMilestoneEscrow.Inexact.selector);
            escrow.contribute(100e6);
        }
        odd.setSkew(0);
        vm.prank(funder);
        escrow.contribute(100e6);
        assertEq(escrow.raised(), 100e6);
    }

    function _assertBlocked(Reenterer thief) private view {
        assertTrue(thief.called());
        assertTrue(!thief.succeeded());
        assertRevertReason(
            thief.answer(), abi.encodeWithSelector(ReentrancyGuard.ReentrancyGuardReentrantCall.selector)
        );
    }

    /// @dev The token calls the wallet while the money moves. Each entry point is entered from inside another.
    function test_reentry_contributeAndRefund() public {
        OddToken odd = _openOdd();
        Reenterer thief = new Reenterer();
        odd.mint(address(thief), 200e6);
        thief.exec(address(odd), abi.encodeCall(odd.approve, (address(escrow), type(uint256).max)));

        odd.setHook(address(thief));
        thief.prepare(address(escrow), abi.encodeCall(escrow.contribute, (50e6)));
        thief.exec(address(escrow), abi.encodeCall(escrow.contribute, (100e6)));
        _assertBlocked(thief);
        assertEq(escrow.contributionOf(address(thief)), 100e6);

        vm.warp(START + 30 days + 1);
        escrow.expire();
        odd.setHook(address(thief));
        thief.prepare(address(escrow), abi.encodeCall(escrow.refund, ()));
        thief.exec(address(escrow), abi.encodeCall(escrow.refund, ()));
        _assertBlocked(thief);
        assertEq(odd.balanceOf(address(thief)), 200e6);
        assertEq(odd.balanceOf(address(escrow)), 0);
    }

    function test_reentry_withdraw() public {
        OddToken odd = new OddToken();
        Reenterer thief = new Reenterer();
        escrow = new MilestoneEscrow(
            address(thief), COORD, IERC20(address(odd)), uint64(START + 30 days), _terms(_amounts(100e6, 200e6))
        );
        odd.mint(funder, 300e6);
        vm.prank(funder);
        odd.approve(address(escrow), type(uint256).max);
        vm.prank(funder);
        escrow.contribute(300e6);
        _release();
        odd.setHook(address(thief));
        thief.prepare(address(escrow), abi.encodeCall(escrow.withdraw, ()));
        thief.exec(address(escrow), abi.encodeCall(escrow.withdraw, ()));
        _assertBlocked(thief);
        assertEq(odd.balanceOf(address(thief)), 100e6);
        assertEq(odd.balanceOf(address(escrow)), 200e6);
    }
}
