// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../src/v3/MilestoneEscrow.sol";
import {IReviewCoordinator} from "../../src/v3/interfaces/IReviewCoordinator.sol";
import {V3Base} from "./base/V3Base.sol";

/// @notice One project from start to end, for `forge test --match-contract V3GasTest --gas-report`.
contract V3GasTest is V3Base {
    function setUp() public {
        _deploy();
        _seats(12);
        _skip(7 days);
    }

    function test_gasOfOneAppealedProject() public {
        (bytes32 id, MilestoneEscrow escrow) = _funded(_amounts(100 * UNIT, 100 * UNIT));
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor(0, 12));
        _process();
        _decide(id, escrow, IReviewCoordinator.Decision.Approved);
        (uint256 caseId, uint256 panel) = _challenge(id, escrow, funder);
        _word(panel, _wordFor([uint256(1), 2, 3], 12));
        _process();
        address[3] memory jurors = _jurors(caseId);
        for (uint256 i = 0; i < 3; ++i) {
            _commit(caseId, jurors[i], 2);
        }
        _skip(3 days + 1);
        for (uint256 i = 0; i < 3; ++i) {
            _reveal(caseId, jurors[i], 2);
        }
        court.settle(caseId);
        coordinator.settle(id, 0, 1);
        assertTrue(!pool.seat(0).reviewing);
    }
}
