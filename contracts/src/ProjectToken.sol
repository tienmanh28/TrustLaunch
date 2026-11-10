// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @notice Optional fixed-supply project token; holds no authority over TrustLaunch escrow.
/// @dev Votes are opt-in checkpoints only. No Governor, admin, mint, burn or permit entry point is added.
contract ProjectToken is ERC20Votes {
    /// @param name_ Token display name and EIP-712 domain name, at most 31 UTF-8 bytes in OpenZeppelin 5.7.0.
    /// @param symbol_ Token display symbol.
    /// @param initialSupply_ Raw token units, including decimals; zero is allowed, maximum is type(uint208).max.
    /// @param initialHolder_ Nonzero recipient of the entire supply; may be an EOA or contract.
    constructor(string memory name_, string memory symbol_, uint256 initialSupply_, address initialHolder_)
        ERC20(name_, symbol_)
        EIP712(name_, "1")
    {
        _mint(initialHolder_, initialSupply_);
    }
}
