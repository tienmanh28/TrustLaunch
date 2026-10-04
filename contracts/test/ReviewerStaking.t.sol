// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

contract ReviewerStakingTest is TestBase {
    MockUSDC internal token;
    ReviewerStaking internal staking;
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant CREATOR = address(0xCAFE);

    function setUp() public {
        token = new MockUSDC(type(uint128).max);
        staking = new ReviewerStaking(IERC20(address(token)), address(this));
        token.transfer(REVIEWER, 10000e6);
        vm.prank(REVIEWER);
        token.approve(address(staking), type(uint256).max);
    }

    function deposit(uint256 amount) internal {
        vm.prank(REVIEWER);
        staking.stake(amount);
    }

    function addLock(uint256 id) internal {
        staking.lock(bytes32(id), REVIEWER, CREATOR);
    }

    function check(uint256 t, uint256 l, uint256 q, uint256 count) internal view {
        assertEq(staking.principal(REVIEWER), t);
        assertEq(staking.lockedStake(REVIEWER), l);
        assertEq(staking.pendingWithdrawal(REVIEWER), q);
        assertEq(staking.availableStake(REVIEWER), t - l - q);
        assertEq(staking.activeReviewCount(REVIEWER), count);
    }

    function testStakeExactAndTopUp() public {
        vm.expectRevert(ReviewerStaking.ZeroAmount.selector);
        vm.prank(REVIEWER);
        staking.stake(0);
        deposit(100e6);
        deposit(50e6);
        check(150e6, 0, 0, 0);
        assertEq(token.balanceOf(address(staking)), 150e6);
        assertEq(staking.MINIMUM_STAKE(), 100 * 10 ** 6);
        assertEq(staking.BOND_PER_REVIEW(), 100e6);
        assertEq(staking.INACTIVITY_SLASH(), 10 * 10 ** 6);
        assertEq(staking.WITHDRAWAL_DELAY(), 48 hours);
    }

    function testWithdrawalReservationClock() public {
        deposit(150e6);
        vm.prank(REVIEWER);
        staking.requestWithdraw(100e6);
        uint256 ready = staking.withdrawalReadyAt(REVIEWER);
        deposit(50e6);
        assertEq(staking.withdrawalReadyAt(REVIEWER), ready);
        vm.expectRevert(ReviewerStaking.WithdrawalPending.selector);
        vm.prank(REVIEWER);
        staking.requestWithdraw(1);
        vm.warp(block.timestamp + 1);
        vm.prank(REVIEWER);
        staking.cancelWithdraw();
        assertEq(staking.withdrawalReadyAt(REVIEWER), 0);
        vm.prank(REVIEWER);
        staking.requestWithdraw(100e6);
        assertEq(staking.withdrawalReadyAt(REVIEWER), ready + 1);
        check(200e6, 0, 100e6, 0);
    }

    function testWithdrawalBoundary() public {
        deposit(150e6);
        vm.prank(REVIEWER);
        staking.requestWithdraw(150e6);
        uint256 ready = staking.withdrawalReadyAt(REVIEWER);
        vm.warp(ready - 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.WithdrawalNotReady.selector, ready));
        vm.prank(REVIEWER);
        staking.withdraw();
        vm.warp(ready);
        uint256 beforeBalance = token.balanceOf(REVIEWER);
        vm.prank(REVIEWER);
        staking.withdraw();
        assertEq(token.balanceOf(REVIEWER) - beforeBalance, 150e6);
        check(0, 0, 0, 0);
        vm.expectRevert(ReviewerStaking.NoWithdrawalRequest.selector);
        vm.prank(REVIEWER);
        staking.withdraw();
    }

    function testWithdrawAvailableWithLocks() public {
        deposit(150e6);
        addLock(1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InsufficientAvailableStake.selector, 51e6, 50e6));
        vm.prank(REVIEWER);
        staking.requestWithdraw(51e6);
        vm.prank(REVIEWER);
        staking.requestWithdraw(50e6);
        check(150e6, 100e6, 50e6, 1);
        vm.warp(staking.withdrawalReadyAt(REVIEWER));
        vm.prank(REVIEWER);
        staking.withdraw();
        check(100e6, 100e6, 0, 1);
    }

    function testCapacityNoCollateralReuse() public {
        deposit(100e6 - 1);
        assertTrue(!staking.isEligible(REVIEWER));
        deposit(1);
        assertTrue(staking.isEligible(REVIEWER));
        addLock(1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InsufficientAvailableStake.selector, 100e6, 0));
        addLock(2);
        deposit(400e6);
        for (uint256 i = 2; i <= 4; i++) {
            addLock(i);
        }
        assertEq(staking.remainingCapacity(REVIEWER), 0);
        check(500e6, 400e6, 0, 4);
        vm.expectRevert(ReviewerStaking.CapacityExceeded.selector);
        addLock(5);
    }

    function testStakingAuthorityAndUniqueLock() public {
        deposit(100e6);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.Unauthorized.selector, REVIEWER));
        vm.prank(REVIEWER);
        staking.lock(bytes32(uint256(1)), REVIEWER, CREATOR);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.Unauthorized.selector, REVIEWER));
        vm.prank(REVIEWER);
        staking.settleLock(bytes32(uint256(1)), false);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.Unauthorized.selector, REVIEWER));
        vm.prank(REVIEWER);
        staking.settleLock(bytes32(uint256(1)), true);
        addLock(1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.DuplicateLock.selector, bytes32(uint256(1))));
        addLock(1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.InvalidLockState.selector, bytes32(uint256(2))));
        staking.settleLock(bytes32(uint256(2)), true);
    }

    function testDecisionReleaseAtomic() public {
        deposit(100e6);
        addLock(1);
        staking.settleLock(bytes32(uint256(1)), false);
        check(100e6, 0, 0, 0);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.AlreadySettled.selector, bytes32(uint256(1))));
        staking.settleLock(bytes32(uint256(1)), true);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.DuplicateLock.selector, bytes32(uint256(1))));
        addLock(1);
    }

    function testFixedPartialSlashAndRelease() public {
        deposit(250e6);
        addLock(1);
        addLock(2);
        vm.prank(REVIEWER);
        staking.requestWithdraw(50e6);
        staking.settleLock(bytes32(uint256(1)), true);
        check(240e6, 100e6, 50e6, 1);
        assertEq(staking.slashCredit(CREATOR), 10e6);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.AlreadySettled.selector, bytes32(uint256(1))));
        staking.settleLock(bytes32(uint256(1)), true);
        staking.settleLock(bytes32(uint256(2)), false);
        check(240e6, 0, 50e6, 0);
    }

    function testEligibilityAfterSlash() public {
        deposit(100e6);
        addLock(1);
        staking.settleLock(bytes32(uint256(1)), true);
        assertTrue(!staking.isEligible(REVIEWER));
        deposit(10e6);
        assertTrue(staking.isEligible(REVIEWER));
        vm.prank(REVIEWER);
        staking.requestWithdraw(1);
        assertTrue(!staking.isEligible(REVIEWER));
    }

    function testSlashCreditPull() public {
        deposit(100e6);
        addLock(1);
        staking.settleLock(bytes32(uint256(1)), true);
        vm.expectRevert(ReviewerStaking.NothingToClaim.selector);
        vm.prank(REVIEWER);
        staking.claimSlashCredit();
        vm.prank(CREATOR);
        staking.claimSlashCredit();
        assertEq(token.balanceOf(CREATOR), 10e6);
        assertEq(staking.totalSlashCredit(), 0);
        assertEq(staking.totalPrincipal(), 90e6);
        vm.expectRevert(ReviewerStaking.NothingToClaim.selector);
        vm.prank(CREATOR);
        staking.claimSlashCredit();
    }

    function testDonationsAreSurplus() public {
        token.transfer(address(staking), 100e6);
        assertEq(staking.principal(address(this)), 0);
        assertEq(staking.remainingCapacity(address(this)), 0);
        assertEq(staking.totalPrincipal(), 0);
    }

    event ReviewerStaked(address indexed reviewer, uint256 amount);
    event StakeLocked(
        bytes32 indexed reviewId, address indexed assignedReviewer, address indexed beneficiary, uint256 bond
    );
    event StakeSlashed(
        bytes32 indexed reviewId, address indexed assignedReviewer, address indexed beneficiary, uint256 slashAmount
    );
    event StakeReleased(bytes32 indexed reviewId, address indexed assignedReviewer, uint256 releasedAmount);

    function testIndexedSettlementEvents() public {
        vm.expectEmit(true, false, false, true, address(staking));
        emit ReviewerStaked(REVIEWER, 100e6);
        deposit(100e6);
        vm.expectEmit(true, true, true, true, address(staking));
        emit StakeLocked(bytes32(uint256(1)), REVIEWER, CREATOR, 100e6);
        addLock(1);
        vm.expectEmit(true, true, true, true, address(staking));
        emit StakeSlashed(bytes32(uint256(1)), REVIEWER, CREATOR, 10e6);
        vm.expectEmit(true, true, false, true, address(staking));
        emit StakeReleased(bytes32(uint256(1)), REVIEWER, 90e6);
        staking.settleLock(bytes32(uint256(1)), true);
    }

    function testFuzzCanonicalAttemptIdentity(bytes32 project, uint256 milestone, address escrow) public {
        bytes32 first =
            keccak256(abi.encode(block.chainid, address(this), address(0x1234), project, escrow, milestone, uint8(1)));
        bytes32 retry =
            keccak256(abi.encode(block.chainid, address(this), address(0x1234), project, escrow, milestone, uint8(2)));
        assertTrue(first != retry);
        deposit(200e6);
        staking.lock(first, REVIEWER, CREATOR);
        staking.lock(retry, REVIEWER, CREATOR);
        staking.settleLock(first, true);
        check(190e6, 100e6, 0, 1);
        vm.expectRevert(abi.encodeWithSelector(ReviewerStaking.AlreadySettled.selector, first));
        staking.settleLock(first, false);
        staking.settleLock(retry, false);
        check(190e6, 0, 0, 0);
    }

    function testFuzzDeposit(uint96 amountSeed) public {
        uint256 amount = bound(amountSeed, 1, 10000e6);
        deposit(amount);
        check(amount, 0, 0, 0);
    }

    function testFuzzLockReleaseAndSlash(uint96 seed, uint8 countSeed, bool timeout) public {
        uint256 amount = bound(seed, 100e6, 10000e6);
        deposit(amount);
        uint256 count = bound(countSeed, 1, 4);
        if (count > amount / 100e6) count = amount / 100e6;
        for (uint256 i = 1; i <= count; i++) {
            addLock(i);
        }
        check(amount, count * 100e6, 0, count);
        for (uint256 i = 1; i <= count; i++) {
            staking.settleLock(bytes32(i), timeout);
        }
        uint256 slash = timeout ? count * 10e6 : 0;
        check(amount - slash, 0, 0, 0);
        assertEq(staking.slashCredit(CREATOR), slash);
    }

    function testFuzzWithdrawal(uint96 seed, uint96 withdrawalSeed) public {
        uint256 amount = bound(seed, 100e6, 10000e6);
        deposit(amount);
        addLock(1);
        uint256 available = amount - 100e6;
        if (available == 0) return;
        uint256 requested = bound(withdrawalSeed, 1, available);
        vm.prank(REVIEWER);
        staking.requestWithdraw(requested);
        check(amount, 100e6, requested, 1);
        vm.warp(staking.withdrawalReadyAt(REVIEWER) + 1);
        vm.prank(REVIEWER);
        staking.withdraw();
        check(amount - requested, 100e6, 0, 1);
    }
}
