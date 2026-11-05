// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @dev TEST ONLY: a dedicated voting asset, not ProjectToken or approved protocol tokenomics.
contract GovernanceVotesFixture is ERC20Votes {
    constructor(address[] memory holders, uint256[] memory balances)
        ERC20("Protocol vote fixture", "TESTVOTE")
        EIP712("Protocol vote fixture", "1")
    {
        require(holders.length == balances.length, "fixture lengths");
        for (uint256 i; i < holders.length; ++i) {
            _mint(holders[i], balances[i]);
        }
    }
}

contract TimestampVotesFixture is GovernanceVotesFixture {
    constructor(address[] memory holders, uint256[] memory balances) GovernanceVotesFixture(holders, balances) {}

    function clock() public view override returns (uint48) {
        return uint48(block.timestamp);
    }

    function CLOCK_MODE() public pure override returns (string memory) {
        return "mode=timestamp";
    }
}

contract MissingClockVotesFixture {
    function getPastVotes(address, uint256) external pure returns (uint256) {
        return 0;
    }

    function getPastTotalSupply(uint256) external pure returns (uint256) {
        return 0;
    }
}
