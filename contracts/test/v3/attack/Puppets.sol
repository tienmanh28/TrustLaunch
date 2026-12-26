// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice A contract wallet. It does what a test tells it, and it can do one more thing while it receives ETH.
contract Puppet {
    Puppet private actor;
    address private target;
    uint256 private value;
    bytes private data;
    bool public armed;
    uint256 public runs;
    bool public worked;
    bytes public answer;

    function exec(address to, uint256 amount, bytes calldata input) external returns (bool ok, bytes memory result) {
        (ok, result) = to.call{value: amount}(input);
    }

    /// @dev The next ETH that arrives makes `who` send this call. It runs once, so nested refunds do not loop.
    function arm(Puppet who, address to, uint256 amount, bytes calldata input) external {
        (actor, target, value, data) = (who, to, amount, input);
        armed = true;
    }

    receive() external payable {
        if (!armed) return;
        armed = false;
        ++runs;
        (worked, answer) = actor.exec(target, value, data);
    }
}

/// @notice A payer that never accepts ETH.
contract Refuser {
    error NoThanks();

    function exec(address to, uint256 amount, bytes calldata input) external returns (bool ok, bytes memory result) {
        (ok, result) = to.call{value: amount}(input);
    }

    receive() external payable {
        revert NoThanks();
    }
}

/// @notice A hostile token: during one chosen transfer it lets somebody else act, before or after the money moves.
contract HookToken {
    mapping(address who => uint256) public balanceOf;
    mapping(address owner => mapping(address spender => uint256)) public allowance;

    Puppet private actor;
    address private target;
    uint256 private value;
    bytes private data;
    bool private before;
    bool public armed;
    uint256 public runs;
    bool public worked;
    bytes public answer;

    constructor(uint256 supply) {
        balanceOf[msg.sender] = supply;
    }

    function arm(Puppet who, address to, uint256 amount, bytes calldata input, bool beforeMove) external {
        (actor, target, value, data, before) = (who, to, amount, input, beforeMove);
        armed = true;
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
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) allowance[from][msg.sender] = allowed - amount;
        _move(from, to, amount);
        return true;
    }

    function _move(address from, address to, uint256 amount) private {
        if (armed && before) _hook();
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        if (armed) _hook();
    }

    function _hook() private {
        armed = false;
        ++runs;
        (worked, answer) = actor.exec(target, value, data);
    }
}
