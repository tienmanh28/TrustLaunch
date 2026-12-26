// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyBase} from "./ReentrancyBase.sol";

/// @notice The four places that send ETH back, each re-entered with every state-changing function.
/// The payer is a contract wallet: creator in submit, requestReviewer and one challenge, funder and challenger elsewhere.
abstract contract ReentrancyEthCases is ReentrancyBase {
    uint256 private constant SURPLUS = 0.02 ether;

    function _nest(string memory name, address target, bytes memory data) private {
        _nestEverything(_outer(name, address(payer), target, SURPLUS, data), false, target);
    }

    function test_refundOfSubmit() public {
        _nest("submit", address(coordinator), _submitCall("working"));
    }

    function test_refundOfRequestReviewer() public {
        _nest("requestReviewer", address(coordinator), _reviewerCall("inReview"));
    }

    function test_refundOfChallenge_asFunder() public {
        _nest("challenge", address(court), _challengeCall("held"));
    }

    function test_refundOfChallenge_asCreator() public {
        _nest("challenge a rejection", address(court), _challengeCall("heldRejected"));
    }

    function test_refundOfRequestPanel() public {
        _nest("requestPanel", address(court), abi.encodeCall(court.requestPanel, (caseOf["asked"])));
    }
}

contract ReentrancyEthEmptyQueueTest is ReentrancyEthCases {
    function setUp() public {
        _build(false, false);
    }
}

/// @dev A draw with its word is waiting, so a nested processDraws has work to do.
contract ReentrancyEthBusyQueueTest is ReentrancyEthCases {
    function setUp() public {
        _build(false, true);
    }
}
