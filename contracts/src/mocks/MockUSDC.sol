// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../interfaces/IERC20.sol";

/// @notice Six-decimal demo token. It is not production USDC and has no protocol utility.
contract MockUSDC is IERC20 {
    string public constant name = "TrustLaunch Mock USDC";
    string public constant symbol = "mUSDC";
    uint8 public constant decimals = 6;

    uint256 public constant FAUCET_AMOUNT = 1_000e6;
    uint256 public constant FAUCET_LIFETIME_CAP = 10_000e6;
    uint256 public constant FAUCET_COOLDOWN = 1 days;

    uint256 public totalSupply;
    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public override allowance;
    mapping(address => uint256) public faucetMinted;
    mapping(address => uint256) public lastFaucetAt;

    error ZeroAddress();
    error InsufficientBalance();
    error InsufficientAllowance();
    error FaucetCooldownActive(uint256 availableAt);
    error FaucetCapReached();

    event Transfer(address indexed from, address indexed to, uint256 amount);
    event Approval(address indexed owner, address indexed spender, uint256 amount);
    event FaucetClaimed(address indexed account, uint256 amount);

    constructor(uint256 initialSupply) {
        _mint(msg.sender, initialSupply);
    }

    function transfer(address to, uint256 amount) external override returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external override returns (bool) {
        if (spender == address(0)) revert ZeroAddress();
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < amount) revert InsufficientAllowance();
            unchecked {
                allowance[from][msg.sender] = allowed - amount;
            }
            emit Approval(from, msg.sender, allowance[from][msg.sender]);
        }
        _transfer(from, to, amount);
        return true;
    }

    function faucet() external returns (uint256 amount) {
        uint256 minted = faucetMinted[msg.sender];
        if (minted >= FAUCET_LIFETIME_CAP) revert FaucetCapReached();

        uint256 lastClaim = lastFaucetAt[msg.sender];
        if (lastClaim != 0 && block.timestamp < lastClaim + FAUCET_COOLDOWN) {
            revert FaucetCooldownActive(lastClaim + FAUCET_COOLDOWN);
        }

        amount = FAUCET_AMOUNT;
        uint256 remaining = FAUCET_LIFETIME_CAP - minted;
        if (amount > remaining) amount = remaining;

        faucetMinted[msg.sender] = minted + amount;
        lastFaucetAt[msg.sender] = block.timestamp;
        _mint(msg.sender, amount);
        emit FaucetClaimed(msg.sender, amount);
    }

    function _transfer(address from, address to, uint256 amount) internal {
        if (to == address(0)) revert ZeroAddress();
        uint256 fromBalance = balanceOf[from];
        if (fromBalance < amount) revert InsufficientBalance();
        unchecked {
            balanceOf[from] = fromBalance - amount;
            balanceOf[to] += amount;
        }
        emit Transfer(from, to, amount);
    }

    function _mint(address to, uint256 amount) internal {
        if (to == address(0)) revert ZeroAddress();
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }
}
