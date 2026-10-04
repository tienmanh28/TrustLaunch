// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "./interfaces/IERC20.sol";
import {SafeTransferLib} from "./libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "./libraries/ReentrancyGuard.sol";

/// @notice Fixed collateral ledger for the six-decimal MockUSDC learning asset.
/// @dev Only standard exact-transfer ERC20 behavior is supported. The immutable coordinator
/// authenticates consent, creator identity and objective outcomes; this contract enforces bounds.
contract ReviewerStaking is ReentrancyGuard {
    using SafeTransferLib for IERC20;

    uint256 public constant MINIMUM_STAKE = 100e6;
    uint256 public constant BOND_PER_REVIEW = 100e6;
    uint256 public constant INACTIVITY_SLASH = 10e6;
    uint256 public constant WITHDRAWAL_DELAY = 48 hours;
    uint256 public constant MAX_CONCURRENT_REVIEWS = 4;

    IERC20 public immutable token;
    address public immutable coordinator;
    mapping(address => uint256) public principal;
    mapping(address => uint256) public lockedStake;
    mapping(address => uint256) public pendingWithdrawal;
    mapping(address => uint256) public withdrawalReadyAt;
    mapping(address => uint256) public activeReviewCount;
    mapping(address => uint256) public slashCredit;
    uint256 public totalPrincipal;
    uint256 public totalSlashCredit;

    enum LockState {
        Absent,
        Locked,
        Settled
    }

    struct CollateralLock {
        address assignedReviewer;
        address beneficiary;
        LockState state;
        bool timedOut;
    }
    mapping(bytes32 => CollateralLock) public locks;

    error Unauthorized(address caller);
    error InvalidBinding();
    error UnsupportedToken();
    error UnsupportedTokenBehavior();
    error InvalidReviewer(address reviewer);
    error ZeroAmount();
    error InsufficientAvailableStake(uint256 required, uint256 actual);
    error WithdrawalPending();
    error NoWithdrawalRequest();
    error WithdrawalNotReady(uint256 readyAt);
    error IneligibleReviewer(address reviewer);
    error CapacityExceeded();
    error DuplicateLock(bytes32 reviewId);
    error InvalidLockState(bytes32 reviewId);
    error AlreadySettled(bytes32 reviewId);
    error NothingToClaim();
    error TimestampOverflow();

    event ReviewerStaked(address indexed reviewer, uint256 amount);
    event WithdrawalRequested(address indexed reviewer, uint256 amount, uint256 readyAt);
    event WithdrawalCancelled(address indexed reviewer, uint256 amount);
    event StakeWithdrawn(address indexed reviewer, uint256 amount);
    event StakeLocked(
        bytes32 indexed reviewId, address indexed assignedReviewer, address indexed beneficiary, uint256 bond
    );
    event StakeReleased(bytes32 indexed reviewId, address indexed assignedReviewer, uint256 releasedAmount);
    event StakeSlashed(
        bytes32 indexed reviewId, address indexed assignedReviewer, address indexed beneficiary, uint256 slashAmount
    );
    event SlashCreditClaimed(address indexed beneficiary, uint256 amount);

    /// @dev Coordinator may still be constructing its child, so no coordinator code-length check.
    constructor(IERC20 token_, address coordinator_) {
        if (address(token_).code.length == 0 || coordinator_ == address(0) || coordinator_ == address(this)) {
            revert InvalidBinding();
        }
        (bool success, bytes memory data) = address(token_).staticcall(abi.encodeWithSignature("decimals()"));
        if (!success || data.length != 32 || abi.decode(data, (uint256)) != 6) revert UnsupportedToken();
        token = token_;
        coordinator = coordinator_;
    }

    modifier onlyCoordinator() {
        if (msg.sender != coordinator) revert Unauthorized(msg.sender);
        _;
    }

    /// @notice Principal excluding active bonds and the single pending withdrawal.
    function availableStake(address reviewer) public view returns (uint256) {
        return principal[reviewer] - lockedStake[reviewer] - pendingWithdrawal[reviewer];
    }

    /// @notice Number of additional bonds permitted by both collateral and the wallet cap.
    function remainingCapacity(address reviewer) public view returns (uint256) {
        if (principal[reviewer] < MINIMUM_STAKE) return 0;
        uint256 collateralCapacity = availableStake(reviewer) / BOND_PER_REVIEW;
        uint256 slots = MAX_CONCURRENT_REVIEWS - activeReviewCount[reviewer];
        return collateralCapacity < slots ? collateralCapacity : slots;
    }

    /// @notice Economic eligibility only; project-specific exclusions belong to the coordinator.
    function isEligible(address reviewer) external view returns (bool) {
        return remainingCapacity(reviewer) != 0;
    }

    /// @notice Deposit own principal; top-ups preserve any withdrawal maturity.
    function stake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 beforeBalance = token.safeBalanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        uint256 afterBalance = token.safeBalanceOf(address(this));
        if (afterBalance < beforeBalance || afterBalance - beforeBalance != amount) revert UnsupportedTokenBehavior();
        principal[msg.sender] += amount;
        totalPrincipal += amount;
        emit ReviewerStaked(msg.sender, amount);
    }

    /// @notice Reserve available principal for one withdrawal, maturing after 48 hours.
    function requestWithdraw(uint256 amount) external nonReentrant {
        if (pendingWithdrawal[msg.sender] != 0) revert WithdrawalPending();
        if (amount == 0) revert ZeroAmount();
        uint256 available = availableStake(msg.sender);
        if (amount > available) revert InsufficientAvailableStake(amount, available);
        if (block.timestamp > type(uint256).max - WITHDRAWAL_DELAY) revert TimestampOverflow();
        pendingWithdrawal[msg.sender] = amount;
        withdrawalReadyAt[msg.sender] = block.timestamp + WITHDRAWAL_DELAY;
        emit WithdrawalRequested(msg.sender, amount, withdrawalReadyAt[msg.sender]);
    }

    /// @notice Cancel the reservation; a subsequent request starts a fresh delay.
    function cancelWithdraw() external nonReentrant {
        uint256 amount = pendingWithdrawal[msg.sender];
        if (amount == 0) revert NoWithdrawalRequest();
        delete pendingWithdrawal[msg.sender];
        delete withdrawalReadyAt[msg.sender];
        emit WithdrawalCancelled(msg.sender, amount);
    }

    /// @notice Transfer exactly the pending amount at or after maturity, never active collateral.
    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawal[msg.sender];
        if (amount == 0) revert NoWithdrawalRequest();
        uint256 readyAt = withdrawalReadyAt[msg.sender];
        if (block.timestamp < readyAt) revert WithdrawalNotReady(readyAt);
        delete pendingWithdrawal[msg.sender];
        delete withdrawalReadyAt[msg.sender];
        principal[msg.sender] -= amount;
        totalPrincipal -= amount;
        _pay(msg.sender, amount);
        emit StakeWithdrawn(msg.sender, amount);
    }

    /// @notice Lock one fixed bond under the coordinator's canonical reviewId.
    /// @dev ID = keccak256(abi.encode(chainId, coordinator, Registry, projectId, escrow,
    /// milestoneId, attempt)). Domain separation and full ABI encoding isolate chains,
    /// deployments, projects, milestones and retry attempts; terminal IDs cannot be reused.
    /// The coordinator authenticates this tuple; staking treats the ID as an opaque key.
    function lock(bytes32 reviewId, address assignedReviewer, address beneficiary)
        external
        onlyCoordinator
        nonReentrant
    {
        if (locks[reviewId].state != LockState.Absent) revert DuplicateLock(reviewId);
        if (assignedReviewer == address(0) || assignedReviewer == address(this) || assignedReviewer == coordinator) {
            revert InvalidReviewer(assignedReviewer);
        }
        if (beneficiary == address(0) || beneficiary == address(this) || beneficiary == coordinator) {
            revert InvalidBinding();
        }
        if (activeReviewCount[assignedReviewer] >= MAX_CONCURRENT_REVIEWS) revert CapacityExceeded();
        if (principal[assignedReviewer] < MINIMUM_STAKE) revert IneligibleReviewer(assignedReviewer);
        uint256 available = availableStake(assignedReviewer);
        if (available < BOND_PER_REVIEW) revert InsufficientAvailableStake(BOND_PER_REVIEW, available);
        locks[reviewId] = CollateralLock(assignedReviewer, beneficiary, LockState.Locked, false);
        lockedStake[assignedReviewer] += BOND_PER_REVIEW;
        activeReviewCount[assignedReviewer]++;
        emit StakeLocked(reviewId, assignedReviewer, beneficiary, BOND_PER_REVIEW);
    }

    /// @notice Atomically settle once: release 100, or slash 10 and release the remaining 90.
    /// @dev No caller-supplied amount or destination, and no external payout during settlement.
    function settleLock(bytes32 reviewId, bool timedOut) external onlyCoordinator nonReentrant {
        CollateralLock storage collateral = locks[reviewId];
        if (collateral.state == LockState.Absent) revert InvalidLockState(reviewId);
        if (collateral.state == LockState.Settled) revert AlreadySettled(reviewId);
        collateral.state = LockState.Settled;
        collateral.timedOut = timedOut;
        address reviewer = collateral.assignedReviewer;
        lockedStake[reviewer] -= BOND_PER_REVIEW;
        activeReviewCount[reviewer]--;
        uint256 slashAmount = timedOut ? INACTIVITY_SLASH : 0;
        if (timedOut) {
            principal[reviewer] -= slashAmount;
            totalPrincipal -= slashAmount;
            slashCredit[collateral.beneficiary] += slashAmount;
            totalSlashCredit += slashAmount;
            emit StakeSlashed(reviewId, reviewer, collateral.beneficiary, slashAmount);
        }
        emit StakeReleased(reviewId, reviewer, BOND_PER_REVIEW - slashAmount);
    }

    /// @notice Pull all own creator slash credit; transfer failure restores the credit.
    function claimSlashCredit() external nonReentrant {
        uint256 amount = slashCredit[msg.sender];
        if (amount == 0) revert NothingToClaim();
        delete slashCredit[msg.sender];
        totalSlashCredit -= amount;
        _pay(msg.sender, amount);
        emit SlashCreditClaimed(msg.sender, amount);
    }

    function _pay(address recipient, uint256 amount) private {
        uint256 custodyBefore = token.safeBalanceOf(address(this));
        uint256 recipientBefore = token.safeBalanceOf(recipient);
        token.safeTransfer(recipient, amount);
        uint256 custodyAfter = token.safeBalanceOf(address(this));
        uint256 recipientAfter = token.safeBalanceOf(recipient);
        if (
            custodyAfter > custodyBefore || custodyBefore - custodyAfter != amount || recipientAfter < recipientBefore
                || recipientAfter - recipientBefore != amount
        ) revert UnsupportedTokenBehavior();
    }
}
