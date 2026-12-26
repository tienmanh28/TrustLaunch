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

    /// @dev The refund arrives in the middle of submit. Whoever reads the attempt then must find it complete.
    function test_attemptIsCompleteWhenTheRefundArrives() public {
        bytes memory read = abi.encodeCall(coordinator.attempts, (project["working"], 0, 1));
        payer.arm(payer, address(coordinator), 0, read);
        uint256 draw = pool.drawCount();
        (bool ok,) = payer.exec(address(coordinator), 0.03 ether, _submitCall("working"));
        _yes(ok && payer.runs() == 1 && payer.worked(), "read during the refund");
        Attempt memory seen = abi.decode(payer.answer(), (Attempt));
        _eq(seen.drawPlusOne, draw + 1, "drawPlusOne");
        _eq(seen.requestedAt, _now(), "requestedAt");
        _eq(seen.submittedAt, _now(), "submittedAt");
    }

    /// @dev The challenger gets control back together with the ETH. The bond must be in the Pool before that.
    function test_bondIsPaidBeforeTheRefundArrives() public {
        payer.arm(payer, address(pool), 0, abi.encodeCall(pool.funds, (address(court))));
        uint256 funds = pool.funds(address(court));
        (bool ok,) = payer.exec(address(court), 0.03 ether, _challengeCall("held"));
        _yes(ok && payer.runs() == 1 && payer.worked(), "read during the refund");
        _eq(abi.decode(payer.answer(), (uint256)), funds + 75 * UNIT, "bond");
    }
}

/// @dev A draw with its word is waiting, so a nested processDraws has work to do.
contract ReentrancyEthBusyQueueTest is ReentrancyEthCases {
    function setUp() public {
        _build(false, true);
    }
}
