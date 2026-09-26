// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../../src/interfaces/IERC20.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";

/// @notice Test-only token that attempts to call back into contribute during transferFrom.
contract ReentrantFundingToken is IERC20 {
    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public override allowance;
    MilestoneEscrow public escrow;
    bool public callbackAttempted;
    bytes4 public callbackError;

    constructor(uint256 supply) {
        balanceOf[msg.sender] = supply;
    }

    function setEscrow(MilestoneEscrow target) external {
        require(address(escrow) == address(0), "escrow already set");
        escrow = target;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (msg.sender == address(escrow) && !callbackAttempted) {
            callbackAttempted = true;
            (bool success, bytes memory errorData) =
                address(escrow).call(abi.encodeCall(MilestoneEscrow.contribute, (1)));
            require(!success && errorData.length >= 4, "reentrant call unexpectedly succeeded");
            bytes4 selector;
            assembly {
                selector := mload(add(errorData, 32))
            }
            callbackError = selector;
        }
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}
