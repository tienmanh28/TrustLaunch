// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyBase} from "./ReentrancyBase.sol";

/// @notice Every wallet of the prepared world has approved the Pool without limit and still holds tokens.
/// Whatever one of them does, only that wallet may be charged.
abstract contract AllowanceCases is ReentrancyBase {
    function test_nobodyElseIsCharged() public {
        _give(stranger, 1_000 * UNIT);
        _give(creator, 1_000 * UNIT);
        _give(funder, 1_000 * UNIT);
        address[] memory wallets = new address[](21);
        for (uint256 i = 0; i < 16; ++i) {
            _give(reviewers[i], 1_000 * UNIT);
            wallets[i] = reviewers[i];
        }
        (wallets[16], wallets[17], wallets[18]) = (address(payer), address(fresh), stranger);
        (wallets[19], wallets[20]) = (creator, funder);
        uint256[] memory before = new uint256[](21);
        for (uint256 i = 0; i < 21; ++i) {
            _yes(token.allowance(wallets[i], address(pool)) == type(uint256).max, "leftover allowance");
            before[i] = token.balanceOf(wallets[i]);
            _yes(before[i] >= 1_000 * UNIT, "has something to lose");
        }
        uint256 start = vmx.snapshotState();
        uint256 worked;
        uint256 charged;
        for (uint256 k = 0; k < inner.length; ++k) {
            Call memory c = inner[k];
            if (_send(c)) ++worked;
            for (uint256 i = 0; i < 21; ++i) {
                uint256 left = token.balanceOf(wallets[i]);
                if (left >= before[i]) continue;
                if (wallets[i] != address(c.actor)) revert(string.concat("charged for somebody else: ", c.name));
                ++charged;
            }
            vmx.revertToState(start);
        }
        _yes(worked > 30, "most calls worked");
        _yes(charged >= 8, "and the paying ones charged their own sender");
    }
}

contract AllowanceEmptyQueueTest is AllowanceCases {
    function setUp() public {
        _build(false, false);
    }
}

contract AllowanceBusyQueueTest is AllowanceCases {
    function setUp() public {
        _build(false, true);
    }
}
