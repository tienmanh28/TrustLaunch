// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "./libraries/ReentrancyGuard.sol";

/// @notice One-time funded, non-revocable vesting of one fixed ERC-20 allocation to one immutable beneficiary.
/// @dev Supports exact-transfer, non-rebasing assets such as ProjectToken. Unsolicited tokens remain locked surplus.
contract ProjectVestingVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    address public immutable beneficiary;
    uint256 public immutable allocation;
    uint64 public immutable start;
    uint64 public immutable cliff;
    uint64 public immutable end;

    bool public funded;
    uint256 public released;

    error InvalidAsset();
    error InvalidBeneficiary();
    error InvalidAllocation();
    error InvalidSchedule();
    error AlreadyFunded();
    error FundingWindowClosed();
    error NotFunded();
    error NothingToRelease();
    error UnexpectedTokenBalanceChange();

    event Funded(address indexed funder, uint256 amount);
    event Claimed(address indexed caller, address indexed beneficiary, uint256 amount, uint256 totalReleased);

    constructor(IERC20 asset_, address beneficiary_, uint256 allocation_, uint64 start_, uint64 cliff_, uint64 end_) {
        if (address(asset_).code.length == 0) revert InvalidAsset();
        if (beneficiary_ == address(0) || beneficiary_ == address(this)) revert InvalidBeneficiary();
        if (allocation_ == 0) revert InvalidAllocation();
        if (start_ <= block.timestamp || start_ >= end_ || cliff_ < start_ || cliff_ > end_) {
            revert InvalidSchedule();
        }
        asset = asset_;
        beneficiary = beneficiary_;
        allocation = allocation_;
        start = start_;
        cliff = cliff_;
        end = end_;
    }

    /// @notice Pull exactly the full allocation from the caller, once, strictly before start.
    /// @dev Prior direct transfers are surplus. The shared guard protects both entry points until receipt is verified.
    function fund() external nonReentrant {
        if (funded) revert AlreadyFunded();
        if (block.timestamp >= start) revert FundingWindowClosed();

        uint256 beforeBalance = asset.balanceOf(address(this));
        uint256 funderBefore = asset.balanceOf(msg.sender);
        asset.safeTransferFrom(msg.sender, address(this), allocation);
        uint256 afterBalance = asset.balanceOf(address(this));
        uint256 funderAfter = asset.balanceOf(msg.sender);
        if (
            afterBalance < beforeBalance || afterBalance - beforeBalance != allocation || funderAfter > funderBefore
                || funderBefore - funderAfter != allocation
        ) {
            revert UnexpectedTokenBalanceChange();
        }
        funded = true;
        emit Funded(msg.sender, allocation);
    }

    function fundedAllocation() external view returns (uint256) {
        return funded ? allocation : 0;
    }

    /// @notice Zero before funding/cliff; at cliff catches up from start, and at end releases all rounding dust.
    function vestedAmount(uint256 timestamp) public view returns (uint256) {
        if (!funded || timestamp < cliff) return 0;
        if (timestamp >= end) return allocation;
        return Math.mulDiv(allocation, timestamp - start, uint256(end) - start);
    }

    function releasable() public view returns (uint256) {
        return vestedAmount(block.timestamp) - released;
    }

    /// @notice Anyone may trigger a claim, but every token is sent only to the immutable beneficiary.
    /// @dev CEI plus a shared fund/claim guard. Exact debit/credit checks reject outgoing fees and no-op tokens.
    function claim() external nonReentrant {
        if (!funded) revert NotFunded();
        uint256 amount = releasable();
        if (amount == 0) revert NothingToRelease();

        uint256 vaultBefore = asset.balanceOf(address(this));
        uint256 beneficiaryBefore = asset.balanceOf(beneficiary);
        released += amount;
        asset.safeTransfer(beneficiary, amount);
        uint256 vaultAfter = asset.balanceOf(address(this));
        uint256 beneficiaryAfter = asset.balanceOf(beneficiary);
        if (
            vaultAfter > vaultBefore || vaultBefore - vaultAfter != amount || beneficiaryAfter < beneficiaryBefore
                || beneficiaryAfter - beneficiaryBefore != amount
        ) revert UnexpectedTokenBalanceChange();
        emit Claimed(msg.sender, beneficiary, amount, released);
    }
}
