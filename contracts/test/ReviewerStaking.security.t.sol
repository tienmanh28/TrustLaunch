// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {StakingFaultToken} from "./mocks/StakingFaultToken.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {ReentrancyGuard} from "../src/libraries/ReentrancyGuard.sol";
import {SafeTransferLib} from "../src/libraries/SafeTransferLib.sol";

contract ReviewerStakingSecurityTest is TestBase {
    StakingFaultToken internal token;
    ReviewerStaking internal staking;

    function setUp() public {
        token = new StakingFaultToken();
        staking = new ReviewerStaking(IERC20(address(token)), address(0xC001));
        token.mint(address(this), 1000e6);
        token.approve(address(staking), type(uint256).max);
    }

    function testSafeCallAndExactDeltas() public {
        for (uint256 mode = 1; mode <= 6; mode++) {
            token.configure(mode, address(0), "");
            if (mode == 2) {
                staking.stake(100e6);
                continue;
            }
            (bool ok,) = address(staking).call(abi.encodeCall(ReviewerStaking.stake, (100e6)));
            assertTrue(!ok);
        }
        token.configure(0, address(0), "");
        assertEq(staking.principal(address(this)), 100e6);
        assertEq(token.balanceOf(address(staking)), 100e6);
        assertEq(token.balanceOf(address(this)), 900e6);
    }

    function testPayoutFailureRollback() public {
        staking.stake(300e6);
        vm.prank(address(0xC001));
        staking.lock(bytes32(uint256(1)), address(this), address(this));
        vm.prank(address(0xC001));
        staking.settleLock(bytes32(uint256(1)), true);
        staking.requestWithdraw(100e6);
        vm.warp(staking.withdrawalReadyAt(address(this)));
        for (uint256 mode = 1; mode <= 11; mode++) {
            if (mode == 2 || mode == 7) continue;
            token.configure(mode, address(0), "");
            (bool ok,) = address(staking).call(abi.encodeCall(ReviewerStaking.withdraw, ()));
            assertTrue(!ok);
            (ok,) = address(staking).call(abi.encodeCall(ReviewerStaking.claimSlashCredit, ()));
            assertTrue(!ok);
            assertEq(staking.principal(address(this)), 290e6);
            assertEq(staking.pendingWithdrawal(address(this)), 100e6);
            assertEq(staking.slashCredit(address(this)), 10e6);
        }
        token.configure(2, address(0), "");
        staking.withdraw();
        staking.claimSlashCredit();
        assertEq(staking.principal(address(this)), 190e6);
        assertEq(staking.totalSlashCredit(), 0);
    }

    function testReentrantTransferPaths() public {
        token.configure(7, address(staking), abi.encodeCall(ReviewerStaking.stake, (1)));
        staking.stake(300e6);
        assertEq(uint256(uint32(token.callbackError())), uint256(uint32(ReentrancyGuard.ReentrantCall.selector)));
        staking.requestWithdraw(100e6);
        vm.warp(staking.withdrawalReadyAt(address(this)));
        token.configure(7, address(staking), abi.encodeCall(ReviewerStaking.withdraw, ()));
        staking.withdraw();
        assertEq(uint256(uint32(token.callbackError())), uint256(uint32(ReentrancyGuard.ReentrantCall.selector)));
        vm.prank(address(0xC001));
        staking.lock(bytes32(uint256(1)), address(this), address(this));
        vm.prank(address(0xC001));
        staking.settleLock(bytes32(uint256(1)), true);
        token.configure(7, address(staking), abi.encodeCall(ReviewerStaking.claimSlashCredit, ()));
        staking.claimSlashCredit();
        assertEq(uint256(uint32(token.callbackError())), uint256(uint32(ReentrancyGuard.ReentrantCall.selector)));
    }

    function testMaximumAmountAndAtomicOverflow() public {
        token.mint(address(this), type(uint256).max - 1000e6);
        staking.stake(type(uint256).max);
        assertEq(staking.totalPrincipal(), type(uint256).max);
        token.mint(address(this), 1);
        (bool ok,) = address(staking).call(abi.encodeCall(ReviewerStaking.stake, (1)));
        assertTrue(!ok);
        assertEq(staking.totalPrincipal(), type(uint256).max);
        assertEq(token.balanceOf(address(this)), 1);
    }

    function testBindingsAndTimestampOverflow() public {
        try new ReviewerStaking(IERC20(address(0)), address(this)) {
            revert("staking accepted zero token");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ReviewerStaking.InvalidBinding.selector));
        }
        try new ReviewerStaking(IERC20(address(token)), address(0)) {
            revert("staking accepted zero coordinator");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ReviewerStaking.InvalidBinding.selector));
        }
        staking.stake(100e6);
        vm.warp(type(uint256).max - 47 hours);
        vm.expectRevert(ReviewerStaking.TimestampOverflow.selector);
        staking.requestWithdraw(1);
        assertEq(staking.pendingWithdrawal(address(this)), 0);
    }

    function testSuccessfulNoOpOrRevertingDepositCannotCreditPrincipal() public {
        for (uint256 mode = 10; mode <= 11; mode++) {
            token.configure(mode, address(0), "");
            vm.expectRevert(
                mode == 10
                    ? ReviewerStaking.UnsupportedTokenBehavior.selector
                    : SafeTransferLib.TokenCallFailed.selector
            );
            staking.stake(100e6);
            assertEq(staking.totalPrincipal(), 0);
            assertEq(staking.principal(address(this)), 0);
            assertEq(token.balanceOf(address(staking)), 0);
            assertEq(token.balanceOf(address(this)), 1000e6);
        }
    }
}
