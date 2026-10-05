// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IERC20} from "../../src/interfaces/IERC20.sol";

/// @dev Local-only fault fixture. Modes: exact, false, no return, malformed, fee,
/// inflated credit, reverting query, callback, excessive debit, short debit, successful no-op, reverting transfer.
contract StakingFaultToken is IERC20 {
    uint8 public constant decimals = 6;
    mapping(address => uint256) private balances;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public mode;
    address public target;
    bytes public callback;
    bytes4 public callbackError;

    function mint(address account, uint256 amount) external {
        balances[account] += amount;
    }

    function configure(uint256 mode_, address target_, bytes calldata callback_) external {
        mode = mode_;
        target = target_;
        callback = callback_;
    }

    function balanceOf(address account) external view returns (uint256) {
        require(mode != 6);
        return balances[account];
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return move(msg.sender, to, amount);
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        return move(from, to, amount);
    }

    function move(address from, address to, uint256 amount) internal returns (bool) {
        if (mode == 1) return false;
        if (mode == 10) return true;
        require(mode != 11, "transfer fault");
        balances[from] -= mode == 8 ? amount + 1 : mode == 9 ? amount - 1 : amount;
        balances[to] += mode == 4 ? amount - 1 : mode == 5 ? amount + 1 : amount;
        if (mode == 7) {
            (bool ok, bytes memory reason) = target.call(callback);
            require(!ok, "callback unexpectedly succeeded");
            if (reason.length >= 4) {
                bytes4 selector;
                assembly { selector := mload(add(reason, 32)) }
                callbackError = selector;
            }
        }
        if (mode == 2) {
            assembly { return(0, 0) }
        }
        if (mode == 3) {
            assembly {
                mstore(0, 1)
                return(31, 1)
            }
        }
        return true;
    }
}
