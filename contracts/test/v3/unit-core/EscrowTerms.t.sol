// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {EscrowTestBase} from "./EscrowTestBase.sol";

/// @notice Constructor limits and constants of MilestoneEscrow (spec sections 4 and 5.2).
contract EscrowTermsTest is EscrowTestBase {
    function setUp() public {
        _setUpToken();
    }

    function _list(uint256 count, uint256 amount, uint256 work)
        internal
        pure
        returns (IMilestoneEscrow.Terms[] memory terms)
    {
        terms = new IMilestoneEscrow.Terms[](count);
        for (uint256 i = 0; i < count; ++i) {
            terms[i] = IMilestoneEscrow.Terms(uint128(amount), uint64(work));
        }
    }

    function _good(IMilestoneEscrow.Terms[] memory terms, uint256 deadline) internal returns (MilestoneEscrow made) {
        made = new MilestoneEscrow(creator, COORD, IERC20(address(token)), uint64(deadline), terms);
    }

    function _bad(IMilestoneEscrow.Terms[] memory terms, uint256 deadline) internal {
        try new MilestoneEscrow(creator, COORD, IERC20(address(token)), uint64(deadline), terms) {
            revert("bad terms accepted");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(IMilestoneEscrow.BadTerms.selector));
        }
    }

    function test_constants() public {
        MilestoneEscrow made = _good(_list(1, 100e6, 1 days), START + 1 days);
        assertEq(made.MAX_GOAL(), 500e6);
        assertEq(made.MIN_MILESTONE_AMOUNT(), 100e6);
        assertEq(made.MAX_MILESTONES(), 5);
        assertEq(made.MAX_STRIKES(), 3);
        assertEq(made.MAX_ATTEMPTS(), 4);
        assertEq(made.MAX_FUNDING_DURATION(), 90 days);
        assertEq(made.MIN_WORK(), 1 days);
        assertEq(made.MAX_TOTAL_WORK(), 365 days);
        assertEq(made.CHALLENGE_WINDOW(), 3 days);
        assertEq(made.RETRY_PERIOD(), 7 days);
        assertEq(made.REVIEW_LIMIT(), 20 days);
        assertEq(made.APPEAL_LIMIT(), 10 days);
    }

    function test_constructorStoresTerms() public {
        IMilestoneEscrow.Terms[] memory terms = new IMilestoneEscrow.Terms[](3);
        terms[0] = IMilestoneEscrow.Terms(100e6, 10 days);
        terms[1] = IMilestoneEscrow.Terms(150e6, 20 days);
        terms[2] = IMilestoneEscrow.Terms(125e6, 1 days);
        MilestoneEscrow made = _good(terms, START + 5 days);
        assertEq(made.CREATOR(), creator);
        assertEq(made.COORDINATOR(), COORD);
        assertEq(address(made.TOKEN()), address(token));
        assertEq(made.GOAL(), 375e6);
        assertEq(made.FUNDING_DEADLINE(), START + 5 days);
        assertEq(made.milestoneCount(), 3);
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(made.terms(i).amount, terms[i].amount);
            assertEq(made.terms(i).workDuration, terms[i].workDuration);
        }
        assertEq(uint256(made.state()), uint256(IMilestoneEscrow.ProjectState.Funding));
        assertEq(made.raised(), 0);
        assertEq(made.creatorCredit(), 0);
        assertEq(made.refundPool(), 0);
        assertEq(made.current(), 0);
        assertEq(made.attempt(), 0);
        assertEq(made.strikes(), 0);
    }

    function test_milestoneCountFrom1To5() public {
        _bad(_list(0, 100e6, 30 days), START + 1 days);
        _bad(_list(6, 100e6, 1 days), START + 1 days);
        assertEq(_good(_list(1, 100e6, 30 days), START + 1 days).milestoneCount(), 1);
        assertEq(_good(_list(5, 100e6, 30 days), START + 1 days).milestoneCount(), 5);
    }

    function test_everyMilestoneAtLeast100() public {
        _bad(_list(1, 100e6 - 1, 30 days), START + 1 days);
        _bad(_list(1, 0, 30 days), START + 1 days);
        for (uint256 i = 0; i < 3; ++i) {
            IMilestoneEscrow.Terms[] memory terms = _list(3, 120e6, 30 days);
            terms[i].amount = 100e6 - 1;
            _bad(terms, START + 1 days);
            terms[i].amount = 100e6;
            assertEq(_good(terms, START + 1 days).GOAL(), 340e6);
        }
    }

    function test_goalAtMost500ForTheWholeProject() public {
        _bad(_list(1, 500e6 + 1, 30 days), START + 1 days);
        assertEq(_good(_list(1, 500e6, 30 days), START + 1 days).GOAL(), 500e6);
        IMilestoneEscrow.Terms[] memory terms = _list(2, 250e6, 30 days);
        assertEq(_good(terms, START + 1 days).GOAL(), 500e6);
        terms[1].amount = 250e6 + 1;
        _bad(terms, START + 1 days);
        // Two amounts that wrap to a small number if the sum is kept in 128 bits.
        _bad(_list(2, type(uint128).max, 30 days), START + 1 days);
    }

    function test_workAtLeastOneDay() public {
        _bad(_list(1, 100e6, 1 days - 1), START + 1 days);
        _bad(_list(1, 100e6, 0), START + 1 days);
        assertEq(_good(_list(1, 100e6, 1 days), START + 1 days).milestoneCount(), 1);
        IMilestoneEscrow.Terms[] memory terms = _list(3, 100e6, 30 days);
        terms[2].workDuration = 1 days - 1;
        _bad(terms, START + 1 days);
    }

    function test_totalWorkAtMost365Days() public {
        _bad(_list(1, 100e6, 365 days + 1), START + 1 days);
        assertEq(_good(_list(1, 100e6, 365 days), START + 1 days).terms(0).workDuration, 365 days);
        IMilestoneEscrow.Terms[] memory terms = _list(2, 100e6, 1 days);
        terms[1].workDuration = 364 days;
        assertEq(_good(terms, START + 1 days).milestoneCount(), 2);
        terms[1].workDuration = 364 days + 1;
        _bad(terms, START + 1 days);
        // The largest values must be refused as bad terms too, not wrap around.
        _bad(_list(2, 100e6, type(uint64).max), START + 1 days);
        terms[1].workDuration = type(uint64).max;
        _bad(terms, START + 1 days);
    }

    function test_fundingDeadlineWindow() public {
        IMilestoneEscrow.Terms[] memory terms = _list(1, 100e6, 30 days);
        _bad(terms, START - 1);
        _bad(terms, START);
        assertEq(_good(terms, START + 1).FUNDING_DEADLINE(), START + 1);
        assertEq(_good(terms, START + 90 days).FUNDING_DEADLINE(), START + 90 days);
        _bad(terms, START + 90 days + 1);
        _bad(terms, type(uint64).max);
    }
}
