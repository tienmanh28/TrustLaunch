// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {ReentrancyBase} from "./ReentrancyBase.sol";

/// @notice Every token transfer, re-entered with every state-changing function, before and after the money moves.
/// @dev MockUSDC has no hooks. This is a separately deployed set with a hostile token.
abstract contract ReentrancyTokenCases is ReentrancyBase {
    function _nest(string memory name, address actor, address target, bytes memory data) private {
        _nestEverything(_outer(name, actor, target, 0, data), true, target);
    }

    function test_stake() public {
        _nest("stake", address(fresh), address(pool), abi.encodeCall(pool.stake, ()));
    }

    function test_topUp() public {
        _nest("topUp", reviewers[4], address(pool), abi.encodeCall(pool.topUp, (4)));
    }

    function test_withdrawSeat() public {
        _nest("withdrawSeat", reviewers[8], address(pool), abi.encodeCall(pool.withdrawSeat, (8)));
    }

    function test_claim() public {
        _nest("claim", address(payer), address(pool), abi.encodeCall(pool.claim, ()));
    }

    function test_contribute() public {
        bytes memory data = abi.encodeCall(IMilestoneEscrow.contribute, (80 * UNIT));
        _nest("contribute", address(payer), address(_at("funding")), data);
    }

    function test_withdraw() public {
        bytes memory data = abi.encodeCall(IMilestoneEscrow.withdraw, ());
        _nest("withdraw", address(payer), address(_at("done")), data);
    }

    function test_refund() public {
        _nest("refund", address(payer), address(_at("refund")), abi.encodeCall(IMilestoneEscrow.refund, ()));
    }

    function test_challengeBond() public {
        _nest("challenge", address(payer), address(court), _challengeCall("held"));
    }

    // Two halves, because without the optimizer (forge coverage) the whole list needs more gas than one test has.

    function test_createProjectBudget_firstHalf() public {
        _nestBudget(0, inner.length / 2);
    }

    function test_createProjectBudget_secondHalf() public {
        _nestBudget(inner.length / 2, inner.length);
    }

    function _nestBudget(uint256 from, uint256 to) private {
        Call memory outer = _outer("createProject", address(payer), address(registry), 0, _create("outer"));
        _nestRange(outer, true, address(registry), from, to);
    }

    // Burning is a transfer too.

    function test_burnOfASilentReviewer() public {
        _nest("settle silent", address(payer), address(coordinator), _settleCall("silent"));
    }

    function test_burnOfUnavailable() public {
        _nest("unavailable", reviewers[12], address(coordinator), _decideCall("undecided", UNAVAILABLE));
    }

    function test_burnOfACase() public {
        bytes memory data = abi.encodeCall(court.settle, (caseOf["noPanel"]));
        _nest("settle case", address(payer), address(court), data);
    }
}

contract ReentrancyTokenEmptyQueueTest is ReentrancyTokenCases {
    function setUp() public {
        _build(true, false);
    }
}

contract ReentrancyTokenBusyQueueTest is ReentrancyTokenCases {
    function setUp() public {
        _build(true, true);
    }
}
