// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {ReviewBase} from "./ReviewBase.sol";

interface VmAccess {
    function record() external;
    function accesses(address who) external returns (bytes32[] memory reads, bytes32[] memory writes);
}

/// @notice Every row of table 2.5 to the smallest unit. Expected numbers come from the table, not from the contracts.
contract CourtMoneyTest is ReviewBase {
    VmAccess private constant vma = VmAccess(address(uint160(uint256(keccak256("hevm cheat code")))));

    struct Money {
        uint256 challenger;
        uint256 reviewer;
        uint256[3] jurors;
        uint256 burnt;
    }

    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    function _open(bool approval) private returns (uint256 caseId, address challenger) {
        challenger = approval ? funder : creator;
        _held(id, escrow, 0, approval);
        caseId = _panel(id, escrow, challenger, [uint256(1), 2, 3]);
    }

    /// @dev Table 2.5 with full reserves, written as the table writes it.
    function _table(uint8[3] memory votes) private pure returns (Money memory m, bool overturned) {
        (uint256 u, uint256 o, uint256 s) = _count(votes);
        uint8 winner;
        if (u >= 2) {
            winner = 1;
            m.reviewer = 75e6 - 15e6 * u;
            m.burnt = 20e6 * o + 40e6 * s;
        } else if (o >= 2) {
            winner = 2;
            overturned = true;
            m.challenger = 115e6;
            m.burnt = 160e6 - 15e6 * o + 20e6 * u + 40e6 * s;
        } else {
            m.challenger = 75e6;
            m.burnt = 40e6 * s - 15e6 * (u + o);
        }
        for (uint256 i = 0; i < 3; ++i) {
            if (votes[i] != 0 && (winner == 0 || votes[i] == winner)) m.jurors[i] = 15e6;
        }
    }

    function _count(uint8[3] memory votes) private pure returns (uint256 u, uint256 o, uint256 s) {
        for (uint256 i = 0; i < 3; ++i) {
            if (votes[i] == 1) ++u;
            else if (votes[i] == 2) ++o;
            else ++s;
        }
    }

    /// @dev What a juror owes: 20 for the losing side of a decided case, 40 for silence.
    function _due(uint8[3] memory votes, uint256 i) private pure returns (uint256) {
        (uint256 u, uint256 o,) = _count(votes);
        if (votes[i] == 0) return 40e6;
        if (u >= 2 && votes[i] == 2) return 20e6;
        if (o >= 2 && votes[i] == 1) return 20e6;
        return 0;
    }

    function _check(address challenger, Money memory m, uint256 burntBefore) private view {
        _eq(pool.credit(challenger), m.challenger, "challenger");
        _eq(pool.credit(reviewers[0]), m.reviewer, "reviewer");
        for (uint256 i = 0; i < 3; ++i) {
            _eq(pool.credit(reviewers[i + 1]), m.jurors[i], "juror");
        }
        _eq(token.balanceOf(BURN) - burntBefore, m.burnt, "burnt");
        _eq(pool.funds(address(court)), 0, "nothing stays in the Court");
        _balanced();
    }

    // ---------------------------------------------------------------- all 27 votes, both kinds of decision

    function test_everyVote_appealAgainstAnApproval() public {
        _everyVote(true);
    }

    function test_everyVote_appealAgainstARejection() public {
        _everyVote(false);
    }

    function _everyVote(bool approval) private {
        (uint256 caseId, address challenger) = _open(approval);
        uint256 burnt = token.balanceOf(BURN);
        uint256 start = vmx.snapshotState();
        uint256 seen;
        for (uint256 n = 0; n < 27; ++n) {
            uint8[3] memory votes = [uint8(n % 3), uint8((n / 3) % 3), uint8(n / 9)];
            _judge(caseId, votes);
            (Money memory m, bool overturned) = _table(votes);
            _check(challenger, m, burnt);
            _eq(pool.seat(0).balance, overturned ? 0 : 200e6, "reviewer deposit");
            _eq(pool.seat(0).reserve, 40e6, "the reviewer's jury reserve is never touched");
            for (uint256 i = 0; i < 3; ++i) {
                _eq(pool.seat(i + 1).reserve, 40e6 - _due(votes, i), "juror reserve");
                _eq(pool.seat(i + 1).balance, 200e6, "a jury never touches the review deposit");
                _eq(pool.seat(i + 1).duties, 0, "duties");
            }
            _moneyInEqualsMoneyOut(votes, overturned, m);
            coordinator.settle(id, 0, 1);
            _eq(pool.credit(reviewers[0]), m.reviewer + (overturned ? 0 : 20e6), "the 20 fee of section 2.5");
            _eq(coordinator.budget(id), overturned ? 80e6 : 60e6, "budget");
            _balanced();
            ++seen;
            vmx.revertToState(start);
        }
        _eq(seen, 27, "all combinations ran");
    }

    function _moneyInEqualsMoneyOut(uint8[3] memory votes, bool overturned, Money memory m) private pure {
        uint256 moneyIn = 75e6 + (overturned ? 200e6 : 0) + _due(votes, 0) + _due(votes, 1) + _due(votes, 2);
        uint256 moneyOut = m.challenger + m.reviewer + m.jurors[0] + m.jurors[1] + m.jurors[2] + m.burnt;
        _eq(moneyOut, moneyIn, "in equals out");
    }

    // ---------------------------------------------------------------- reserves of 0 to 40

    /// @dev Reserves only move in steps of 20 and 40, so other values are written into storage. The slot is found by
    /// watching what pool.seat reads, and the pool's tokens are lowered by the same amount.
    function _setReserve(uint256 seatId, uint96 reserve) private {
        IReviewerPool.Seat memory s = pool.seat(seatId);
        vma.record();
        pool.seat(seatId);
        (bytes32[] memory reads,) = vma.accesses(address(pool));
        uint256 found;
        for (uint256 i = 0; i < reads.length && found == 0; ++i) {
            uint256 word = uint256(vmx.load(address(pool), reads[i]));
            if (uint96(word) == s.balance && uint96(word >> 96) == s.reserve) {
                word = (word & ~(uint256(type(uint96).max) << 96)) | (uint256(reserve) << 96);
                vmx.store(address(pool), reads[i], bytes32(word));
                ++found;
            }
        }
        _eq(pool.seat(seatId).reserve, reserve, "reserve written");
        _eq(pool.seat(seatId).balance, s.balance, "balance kept");
        _eq(pool.seat(seatId).duties, s.duties, "duties kept");
        vm.prank(address(pool));
        token.transfer(address(0x51), s.reserve - reserve);
    }

    function testFuzz_reserves(uint256 n, bool approval, uint256 r1, uint256 r2, uint256 r3) public {
        // 27 votes exist and a reserve never exceeds 40, so this bounds nothing real away.
        n = bound(n, 0, 26);
        uint8[3] memory votes = [uint8(n % 3), uint8((n / 3) % 3), uint8(n / 9)];
        uint256[3] memory reserves = [bound(r1, 0, 40e6), bound(r2, 0, 40e6), bound(r3, 0, 40e6)];
        _reserveCase(votes, approval, reserves);
    }

    // One test per set of reserves: all 27 votes of all sets in one test would pass the gas limit of a test.
    function test_reserves_empty() public {
        _everyVoteWith([uint256(0), 0, 0]);
    }

    function test_reserves_oneUnit() public {
        _everyVoteWith([uint256(1), 0, 0]);
    }

    function test_reserves_justBelowThirty() public {
        _everyVoteWith([uint256(29_999_999), 40e6, 40e6]);
    }

    function test_reserves_thirty() public {
        _everyVoteWith([uint256(30e6), 40e6, 40e6]);
    }

    function test_reserves_aroundTwenty() public {
        _everyVoteWith([uint256(20e6), 19_999_999, 1]);
    }

    function _everyVoteWith(uint256[3] memory reserves) private {
        uint256 start = vmx.snapshotState();
        uint256 seen;
        for (uint256 n = 0; n < 27; ++n) {
            _reserveCase([uint8(n % 3), uint8((n / 3) % 3), uint8(n / 9)], n % 2 == 0, reserves);
            vmx.revertToState(start);
            ++seen;
        }
        _eq(seen, 27, "all combinations ran");
    }

    function _reserveCase(uint8[3] memory votes, bool approval, uint256[3] memory reserves) private {
        (uint256 caseId, address challenger) = _open(approval);
        for (uint256 i = 0; i < 3; ++i) {
            _setReserve(i + 1, uint96(reserves[i]));
        }
        _balanced();
        uint256 burnt = token.balanceOf(BURN);
        _judge(caseId, votes);
        (Money memory m,) = _table(votes);
        uint256 missing;
        uint256 taken;
        for (uint256 i = 0; i < 3; ++i) {
            uint256 due = _due(votes, i);
            uint256 cut = due < reserves[i] ? due : reserves[i];
            missing += due - cut;
            taken += cut;
            _eq(pool.seat(i + 1).reserve, reserves[i] - cut, "juror reserve");
        }
        (uint256 u, uint256 o, uint256 s) = _count(votes);
        if (u >= 2 || o >= 2) {
            // Winners are paid from the bond or the 200, so only the burnt part shrinks.
            m.burnt -= missing;
        } else {
            // The bond is promised to the challenger, so voters share what was really cut, at most 15 each.
            uint256 opened = 3 - s;
            uint256 each = opened == 0 ? 0 : taken / opened;
            if (each > 15e6) each = 15e6;
            for (uint256 i = 0; i < 3; ++i) {
                m.jurors[i] = votes[i] == 0 ? 0 : each;
            }
            m.burnt = taken - each * opened;
        }
        _check(challenger, m, burnt);
    }

    // ---------------------------------------------------------------- no panel

    function test_nobodyReveals() public {
        (uint256 caseId, address challenger) = _open(true);
        uint256 burnt = token.balanceOf(BURN);
        for (uint256 i = 1; i <= 3; ++i) {
            _commit(caseId, reviewers[i], 1);
        }
        vm.warp(_sealEnd(caseId) + 1 days + 1);
        court.settle(caseId);
        _eq(pool.credit(challenger), 75e6, "challenger");
        _eq(token.balanceOf(BURN) - burnt, 120e6, "3 * 40 burnt");
        for (uint256 i = 1; i <= 3; ++i) {
            _eq(pool.seat(i).reserve, 0, "reserve");
            _eq(pool.credit(reviewers[i]), 0, "no fee for a vote that was not opened");
        }
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Undecided);
        _balanced();
    }

    function test_noPanelEverAsked() public {
        for (uint256 i = 0; i < 2; ++i) {
            uint256 start = vmx.snapshotState();
            bool approval = i == 0;
            address challenger = approval ? funder : creator;
            _held(id, escrow, 0, approval);
            uint256 caseId = _challengeFree(id, escrow, challenger);
            uint256 burnt = token.balanceOf(BURN);
            _skip(3 days + 1);
            court.settle(caseId);
            _eq(pool.credit(challenger), 55e6, "challenger");
            _eq(token.balanceOf(BURN) - burnt, 20e6, "burnt");
            _eq(pool.credit(reviewers[0]), 0, "the reviewer gets none of the 20");
            _eq(pool.funds(address(court)), 0, "nothing stays");
            _result(escrow, 0, 1, IMilestoneEscrow.Result.Undecided);
            _balanced();
            vmx.revertToState(start);
        }
    }

    function test_panelAskedButFailed() public {
        for (uint256 i = 0; i < 2; ++i) {
            uint256 start = vmx.snapshotState();
            bool approval = i == 0;
            address challenger = approval ? funder : creator;
            _held(id, escrow, 0, approval);
            (uint256 caseId, uint256 draw) = _challenge(id, escrow, challenger);
            uint256 burnt = token.balanceOf(BURN);
            _silence(draw);
            _skip(2 days);
            court.settle(caseId);
            _eq(pool.credit(challenger), 75e6, "whole bond");
            _eq(token.balanceOf(BURN), burnt, "nothing burnt");
            _eq(pool.funds(address(court)), 0, "nothing stays");
            _result(escrow, 0, 1, IMilestoneEscrow.Result.Undecided);
            _balanced();
            vmx.revertToState(start);
        }
    }

    /// @dev Credit is a promise until claimed: everybody of an overturned case can take it out.
    function test_everybodyCanClaim() public {
        (uint256 caseId, address challenger) = _open(true);
        _judge(caseId, [2, 2, 1]);
        address[3] memory who = [challenger, reviewers[1], reviewers[2]];
        uint256[3] memory amount = [uint256(115e6), 15e6, 15e6];
        for (uint256 i = 0; i < 3; ++i) {
            uint256 before = token.balanceOf(who[i]);
            vm.prank(who[i]);
            pool.claim();
            _eq(token.balanceOf(who[i]) - before, amount[i], "claimed");
        }
        _balanced();
    }
}
