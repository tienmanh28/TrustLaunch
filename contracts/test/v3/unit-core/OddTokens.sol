// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface ITokenHook {
    function onTokenMoved() external;
}

/// @notice A token that can move less or more than asked, and can call a wallet in the middle of a transfer.
/// MockUSDC always moves the exact amount and calls nobody, so it cannot reach the Inexact and re-entry paths.
contract OddToken {
    string public constant name = "Odd";
    string public constant symbol = "ODD";
    uint8 public constant decimals = 6;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    /// @dev Added to the amount that the receiver gets.
    int256 public skew;
    address public hooked;

    function mint(address to, uint256 amount) external {
        totalSupply += amount;
        balanceOf[to] += amount;
    }

    function setSkew(int256 value) external {
        skew = value;
    }

    function setHook(address who) external {
        hooked = who;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _move(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "odd: allowance");
        if (allowance[from][msg.sender] != type(uint256).max) allowance[from][msg.sender] -= amount;
        _move(from, to, amount);
        return true;
    }

    function _move(address from, address to, uint256 amount) private {
        balanceOf[from] -= amount;
        balanceOf[to] = uint256(int256(balanceOf[to] + amount) + skew);
        address who = hooked;
        if (who != address(0) && (who == from || who == to)) {
            // One call per arming, otherwise a re-entry that works would recurse for ever.
            hooked = address(0);
            ITokenHook(who).onTokenMoved();
        }
    }
}

/// @notice A wallet that, when the token calls it, makes one prepared call and keeps the answer.
contract Reenterer is ITokenHook {
    address private _target;
    bytes private _data;
    bool public called;
    bool public succeeded;
    bytes public answer;

    function prepare(address target, bytes calldata data) external {
        _target = target;
        _data = data;
        called = false;
    }

    function exec(address target, bytes calldata data) external payable returns (bytes memory out) {
        bool ok;
        (ok, out) = target.call{value: msg.value}(data);
        if (!ok) {
            assembly {
                revert(add(out, 32), mload(out))
            }
        }
    }

    function onTokenMoved() external {
        _callBack();
    }

    receive() external payable {
        if (_target != address(0)) _callBack();
    }

    function _callBack() private {
        called = true;
        (succeeded, answer) = _target.call(_data);
    }
}
