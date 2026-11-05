// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @notice Isolated P5-06 display configuration. No existing application consumes this value.
contract SandboxGovernanceConfig {
    uint256 public constant MIN_PAGE_SIZE = 1;
    uint256 public constant MAX_PAGE_SIZE = 100;
    address public immutable timelock;
    uint256 public displayPageSize = 20;

    error InvalidTimelock();
    error UnauthorizedConfigCaller(address caller);
    error InvalidPageSize(uint256 value);

    event DisplayPageSizeChanged(uint256 previousValue, uint256 newValue);

    constructor(address timelock_) {
        if (timelock_ == address(0) || timelock_.code.length == 0) revert InvalidTimelock();
        timelock = timelock_;
    }

    function setDisplayPageSize(uint256 value) external {
        if (msg.sender != timelock) revert UnauthorizedConfigCaller(msg.sender);
        if (value < MIN_PAGE_SIZE || value > MAX_PAGE_SIZE) revert InvalidPageSize(value);
        uint256 previous = displayPageSize;
        displayPageSize = value;
        emit DisplayPageSizeChanged(previous, value);
    }
}
