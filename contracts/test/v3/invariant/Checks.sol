// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {Actions} from "./Actions.sol";

/// @notice Compares the contracts with the books. Every message starts with the invariant of spec section 7 it is
/// about. "books" means that a public value differs from what the spec gives for the same actions.
abstract contract Checks is Actions {
    // What the contracts showed after the previous step, for the invariants that are about a change.
    mapping(uint256 project => uint256) internal lastCredit;
    mapping(uint256 project => uint256) internal lastPlace;
    mapping(uint256 place => IMilestoneEscrow.Result) internal lastResult;

    function _place(uint256 index, uint256 milestone, uint256 attempt) internal pure returns (uint256) {
        return index * 100 + milestone * 10 + attempt;
    }

    /// @dev I4 and I5. Runs after every step, before the books are used for anything else.
    function _observe() internal {
        for (uint256 k = 0; k < liveProjects.length; ++k) {
            uint256 index = liveProjects[k];
            IMilestoneEscrow escrow = projects[index].escrow;
            uint256 credit = escrow.creatorCredit();
            if (credit > lastCredit[index]) {
                // The attempt that was open before this step is the one that was paid.
                Attempt storage paid = attempts[index][lastPlace[index] / 10 % 10][lastPlace[index] % 10];
                _must(finalizing, "I4 credit rose without finalize");
                _must(paid.decision == APPROVED, "I4 credit rose without an approval");
                _must(clock > paid.decidedAt + 3 days, "I4 credit rose within the 3 public days");
            }
            lastCredit[index] = credit;
            uint256 current = escrow.current();
            lastPlace[index] = _place(index, current, escrow.attempt());
            for (uint256 m = 0; m <= current; ++m) {
                uint256 released;
                for (uint256 a = 1; a <= 4; ++a) {
                    uint256 place = _place(index, m, a);
                    IMilestoneEscrow.Result now_ = escrow.result(m, a);
                    if (lastResult[place] != IMilestoneEscrow.Result.None) {
                        _must(now_ == lastResult[place], "I5 a written result changed");
                    }
                    if (now_ == IMilestoneEscrow.Result.Released) ++released;
                    lastResult[place] = now_;
                }
                _must(released <= 1, "I6 milestone released twice");
            }
        }
        finalizing = false;
    }

    /// @return The first problem found, or an empty string.
    function problem() public view returns (string memory) {
        if (violations > 0) return violation;
        string memory text;
        for (uint256 k = 0; k < liveProjects.length; ++k) {
            text = _checkEscrow(liveProjects[k]);
            if (bytes(text).length > 0) return text;
            text = _checkReview(liveProjects[k]);
            if (bytes(text).length > 0) return text;
        }
        text = _checkPoolMoney();
        if (bytes(text).length > 0) return text;
        text = _checkSeats();
        if (bytes(text).length > 0) return text;
        text = _checkCases();
        if (bytes(text).length > 0) return text;
        return _checkWallets();
    }

    function _checkEscrow(uint256 index) private view returns (string memory) {
        Project storage p = projects[index];
        IMilestoneEscrow e = p.escrow;
        uint256 held = token.balanceOf(address(e));
        uint256 credit = e.creatorCredit();
        uint256 released;
        for (uint256 m = 0; m < p.milestones; ++m) {
            for (uint256 a = 1; a <= 4; ++a) {
                IMilestoneEscrow.Result r = e.result(m, a);
                if (r == IMilestoneEscrow.Result.Released) released += amounts[index][m];
                if (r != results[index][m][a]) return "I5 result differs from the books";
            }
        }
        if (_isOver(p)) {
            if (held < credit + e.refundPool()) return "I1 escrow holds too little after the end";
        } else if (held < e.raised() - released + credit) {
            return "I1 escrow holds too little while running";
        }
        if (held != p.raised - p.withdrawn - p.refunded + p.donated) return "I1 escrow balance differs from the books";
        if (credit != p.credit) return "I4 creator credit differs from the books";
        if (e.refundPool() != p.refundPool) return "I6 refund pool differs from the books";
        if (released != p.released) return "I6 released sum differs from the books";
        if (e.raised() != p.raised) return "books: raised";
        if (e.state() != p.state) return "books: project state";
        if (p.state == IMilestoneEscrow.ProjectState.Funding) return "";
        if (e.current() != p.current) return "books: current milestone";
        if (p.state == IMilestoneEscrow.ProjectState.Completed) return "";
        if (e.strikes() != p.strikes) return "books: strikes";
        if (e.attempt() != p.attempt) return "books: attempt";
        if (p.state != IMilestoneEscrow.ProjectState.Active) return "";
        if (e.stage() != p.stage) return "books: stage";
        if (e.workDeadline() != p.workDeadline) return "I10 work deadline differs from the books";
        if (p.stage == IMilestoneEscrow.Stage.Working) return "";
        if (e.stageSince() != p.stageSince) return "I4 start of the stage differs from the books";
        if (e.challengedAt() != p.challengedAt) return "I10 challenge time differs from the books";
        if (p.stage != IMilestoneEscrow.Stage.InReview && e.approved() != p.approved) return "books: decision";
        return "";
    }

    function _checkReview(uint256 index) private view returns (string memory) {
        Project storage p = projects[index];
        if (coordinator.budget(p.id) != p.budget) return "I12 budget differs from the books";
        if (coordinator.openAttempts(p.id) != p.open) return "I12 number of open attempts differs from the books";
        for (uint256 a = 1; a <= p.attempt; ++a) {
            Attempt storage b = attempts[index][p.current][a];
            (
                uint32 draw,
                IReviewCoordinator.Decision decision,
                bool settled,
                bool challenged,
                bool verdictIn,
                bool overturned,
                uint64 submittedAt,
                uint64 requestedAt
            ) = coordinator.attempts(p.id, p.current, a);
            if (settled != b.settled) return "I12 attempt settled or not differs from the books";
            if (draw != b.drawPlusOne) return "I15 draw of the attempt differs from the books";
            if (requestedAt != b.requestedAt) return "I15 request time differs from the books";
            if (submittedAt != b.submittedAt) return "books: submit time";
            if (uint8(decision) != b.decision) return "books: decision of the attempt";
            if (challenged != b.challenged || verdictIn != b.verdictIn || overturned != b.overturned) {
                return "books: appeal flags of the attempt";
            }
        }
        return "";
    }

    function _checkPoolMoney() private view returns (string memory) {
        uint256 owed;
        for (uint256 i = 0; i < openSeats.length; ++i) {
            IReviewerPool.Seat memory s = pool.seat(openSeats[i]);
            owed += uint256(s.balance) + s.reserve;
        }
        for (uint256 i = 0; i < WALLETS; ++i) {
            owed += pool.credit(wallets[i]);
        }
        uint256 budgets;
        for (uint256 i = 0; i < liveProjects.length; ++i) {
            budgets += coordinator.budget(projects[liveProjects[i]].id);
        }
        uint256 forCourt = pool.funds(address(court));
        uint256 forCoordinator = pool.funds(address(coordinator));
        owed += forCourt + forCoordinator;
        uint256 held = token.balanceOf(address(pool));
        if (held < owed) return "I2 pool holds less than it owes";
        if (held != owed + poolDonated) return "I2 pool holds money that belongs to nobody";
        if (forCourt != 75e6 * openCases.length) return "I3 court funds are not 75 per open case";
        if (forCoordinator != budgets) return "I3 coordinator funds are not the sum of the budgets";
        if (token.balanceOf(BURN) != burned) return "books: burned money";
        return "";
    }

    function _checkSeats() private view returns (string memory) {
        // Count the work again from the open attempts and cases, not from the flags in the books.
        uint256[] memory reviews = new uint256[](seats.length);
        uint256[] memory duties = new uint256[](seats.length);
        for (uint256 i = 0; i < openAttempts.length; ++i) {
            AttemptRef storage r = openAttempts[i];
            Attempt storage a = attempts[r.project][r.milestone][r.attempt];
            if (_foundDraw(a.drawPlusOne)) ++reviews[_reviewerSeat(a)];
        }
        for (uint256 i = 0; i < openCases.length; ++i) {
            CaseBook storage c = cases[openCases[i]];
            if (c.drawPlusOne == 0) continue;
            uint32[] storage picks = draws[c.drawPlusOne - 1].picks;
            for (uint256 j = 0; j < picks.length; ++j) {
                ++duties[picks[j]];
            }
        }
        for (uint256 i = 0; i < openSeats.length; ++i) {
            uint256 id = openSeats[i];
            SeatBook storage b = seats[id];
            IReviewerPool.Seat memory s = pool.seat(id);
            if (reviews[id] > 1) return "I9 one seat reviews two attempts";
            if (s.reviewing != (reviews[id] == 1)) return "I9 reviewing flag does not match an open attempt";
            if (s.duties != duties[id]) return "I9 duties do not match the open cases";
            if (s.balance != b.balance) return "I9 review deposit differs from the books";
            if (s.reserve != b.reserve) return "I9 jury reserve differs from the books";
            if (s.owner != b.owner) return "I13 seat owner changed";
            if (s.exitAt != b.exitAt) return "I13 exit time differs from the books";
            if (s.maturesAt != b.maturesAt) return "books: maturity";
            if (s.freedAt != b.freedAt || s.cutAt != b.cutAt) return "books: freed or cut time";
            if ((s.position != type(uint32).max) != b.listed) return "books: seat in the draw list";
            if (b.listed && live[s.position] != id) return "I8 order of the draw list changed";
        }
        if (pool.liveSeats() != live.length) return "books: length of the draw list";
        if (pool.head() != head || pool.drawCount() != draws.length) return "books: draw queue";
        return "";
    }

    function _checkCases() private view returns (string memory) {
        if (court.caseCount() != cases.length) return "books: number of cases";
        for (uint256 i = 0; i < openCases.length; ++i) {
            CaseBook storage b = cases[openCases[i]];
            IAppealCourt.Case memory c = court.getCase(openCases[i]);
            if (c.settled) return "I12 case settled in the contract only";
            if (c.drawPlusOne != b.drawPlusOne) return "books: draw of the case";
            if (c.challenger != b.challenger || c.challengedAt != b.challengedAt || c.publicUntil != b.publicUntil) {
                return "books: case";
            }
            if (c.panelCaller != b.panelCaller) return "books: caller of the panel";
            if (c.reveals != b.reveals) return "books: number of opened votes";
            for (uint256 j = 0; j < 3; ++j) {
                if (c.votes[j] != b.votes[j]) return "books: vote";
                if ((c.sealedVotes[j] != 0) != b.sealedIn[j]) return "books: sealed vote";
            }
        }
        // The last case closed is the one a second settlement would hit first.
        if (cases.length > 0 && court.getCase(cases.length - 1).settled != cases[cases.length - 1].settled) {
            return "I12 last case settled or not differs from the books";
        }
        return "";
    }

    function _checkWallets() private view returns (string memory) {
        uint256 count = openSeats.length;
        address[] memory staying = new address[](count);
        uint256 seated;
        for (uint256 i = 0; i < count; ++i) {
            if (pool.seat(openSeats[i]).exitAt != 0) continue;
            for (uint256 j = 0; j < seated; ++j) {
                if (staying[j] == seats[openSeats[i]].owner) return "I13 a wallet has two seats that stay";
            }
            staying[seated++] = seats[openSeats[i]].owner;
        }
        for (uint256 i = 0; i < WALLETS; ++i) {
            address who = wallets[i];
            if (pool.credit(who) != creditOf[who]) return "I2 credit of a wallet differs from the books";
            if (token.balanceOf(who) != purse[who]) return "I2 tokens of a wallet differ from the books";
            (bool found, uint256 id) = pool.activeSeat(who);
            if (found != (activeSeatPlusOne[who] != 0)) return "I13 active seat differs from the books";
            if (found && id + 1 != activeSeatPlusOne[who]) return "I13 wrong active seat";
        }
        if (pool.walletCount() != seated) return "I13 walletCount is not the number of wallets with a seat";
        if (address(pool).balance + address(coordinator).balance + address(court).balance > 0) {
            return "ETH left behind";
        }
        if (address(wrapper).balance != draws.length * DRAW_PRICE) return "wrapper was not paid once per draw";
        return "";
    }
}
