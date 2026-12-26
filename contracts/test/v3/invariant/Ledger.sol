// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {V3Base} from "../base/V3Base.sol";

/// @notice The books of an imaginary v3 that follows docs/V3_SPEC.vi.md. Everything here is computed from the
/// actions and from literal numbers of the spec. No function in this file reads a contract.
/// @dev Two inputs come from outside, because the spec leaves them open: the address of a new escrow, and the
/// order of the draw list after a seat was removed from it (Actions._unlist reads the order, not the members).
abstract contract Ledger is V3Base {
    uint8 internal constant BY_COORDINATOR = 0;
    uint8 internal constant BY_COURT = 1;

    uint8 internal constant WAITING = 0;
    uint8 internal constant FOUND = 1;
    uint8 internal constant FAILED = 2;

    uint8 internal constant APPROVED = 1;
    uint8 internal constant REJECTED = 2;
    uint8 internal constant UNAVAILABLE = 3;

    // How a project became Refundable.
    uint8 internal constant BY_FUNDING = 1;
    uint8 internal constant BY_WORK = 2;
    uint8 internal constant BY_STRIKES = 3;
    uint8 internal constant BY_ATTEMPTS = 4;

    struct Project {
        bytes32 id;
        MilestoneEscrow escrow;
        address creator;
        uint8 milestones;
        uint8 mood;
        bool archived;
        IMilestoneEscrow.ProjectState state;
        IMilestoneEscrow.Stage stage;
        bool approved;
        uint8 current;
        uint8 attempt;
        uint8 strikes;
        uint8 route;
        uint64 fundingDeadline;
        uint64 workDeadline;
        uint64 stageSince;
        uint64 challengedAt;
        uint256 goal;
        uint256 raised;
        uint256 released;
        uint256 credit;
        uint256 withdrawn;
        uint256 refundPool;
        uint256 refunded;
        uint256 shares;
        uint256 budget;
        uint256 open;
        uint256 donated;
    }

    struct Attempt {
        uint8 draws;
        uint8 decision;
        bool settled;
        bool challenged;
        bool verdictIn;
        bool overturned;
        uint32 drawPlusOne;
        uint32 casePlusOne;
        uint64 submittedAt;
        uint64 requestedAt;
        uint64 decidedAt;
    }

    struct SeatBook {
        address owner;
        uint64 maturesAt;
        uint64 exitAt;
        uint64 freedAt;
        uint64 cutAt;
        bool reviewing;
        bool listed;
        bool closed;
        uint32 duties;
        uint96 balance;
        uint96 reserve;
    }

    /// @param eligible Bit k is set when live[k] may be picked. Fixed when the draw is requested: spec 2.2 says that
    /// nothing a seat owner does later may change the outcome (I8).
    struct Draw {
        uint8 module;
        uint8 count;
        uint8 status;
        bool hasWord;
        uint16 tries;
        uint32 snapshot;
        uint64 requestedAt;
        uint64 resolvedAt;
        uint256 word;
        uint256 eligible;
        uint256 project;
        uint256 milestone;
        uint256 attempt;
        uint32[] picks;
    }

    /// @param intent What the juror sealed: 1 or 2. 3 means the juror decided to stay silent.
    struct CaseBook {
        uint256 project;
        uint8 milestone;
        uint8 attempt;
        address challenger;
        address panelCaller;
        uint32 drawPlusOne;
        uint64 challengedAt;
        uint64 publicUntil;
        bool settled;
        uint8 reveals;
        uint8[3] intent;
        bool[3] sealedIn;
        uint8[3] votes;
    }

    struct AttemptRef {
        uint32 project;
        uint8 milestone;
        uint8 attempt;
    }

    // Counters of what really happened. The checks compare the books with the contracts after every step, so a
    // counted state is a state the contracts were in.
    enum Reach {
        Completed,
        RefundableByFunding,
        RefundableByWork,
        RefundableByStrikes,
        RefundableByAttempts,
        ResultReleased,
        ResultRejected,
        ResultApprovalOverturned,
        ResultRejectionOverturned,
        ResultUndecided,
        VerdictUpheld,
        VerdictOverturned,
        UndecidedBySilence,
        UndecidedPanelNeverAsked,
        UndecidedPanelDrawFailed,
        DrawWaiting,
        DrawFound,
        DrawFailedNoWord,
        DrawFailedExpired,
        DrawFailedBusy,
        DrawFailedExhausted,
        DrawFailedEmptyList,
        ReviewerSilent,
        ReviewerUnavailable,
        ReviewerNeverDrawn,
        ExpiredInReview,
        ExpiredChallenged,
        VerdictAfterEscrowLeft,
        VerdictInLastSecond,
        VerdictTooLate,
        ReserveTooSmall,
        RejectionAcceptedByResubmit,
        ThirdDraw,
        LateWord,
        SecondWord,
        DrawSplitOverCalls,
        ToppedUp,
        SeatWithdrawn,
        SeatPruned,
        WalletRejoined,
        BrokenWrapperRefused,
        ForbiddenCallRefused,
        ProjectArchived,
        WindDown,
        ExclusiveProbe,
        StrangerCalledUpheld,
        StrangerCalledOverturned,
        StrangerCalledUndecided,
        EarlyWithdrawalRefused,
        End
    }

    uint256[49] public reach;

    uint64 public clock;
    bool internal wrapperBroken;
    /// @dev While true the word provider takes money but answers nobody, except through the explicit late answers.
    bool internal wrapperSilent;

    Project[] internal projects;
    mapping(uint256 project => uint256[]) internal amounts;
    mapping(uint256 project => uint64[]) internal works;
    mapping(uint256 project => address[]) internal funders;
    /// @dev What a wallet put in. Never reduced: a funder stays a party.
    mapping(uint256 project => mapping(address wallet => uint256)) internal contributed;
    /// @dev What a wallet can still take a share for.
    mapping(uint256 project => mapping(address wallet => uint256)) internal shareOf;
    mapping(uint256 project => mapping(uint256 milestone => mapping(uint256 attempt => Attempt))) internal attempts;
    mapping(uint256 project => mapping(uint256 milestone => mapping(uint256 attempt => IMilestoneEscrow.Result)))
        internal results;
    mapping(uint256 project => mapping(uint256 milestone => uint256)) internal releases;

    SeatBook[] internal seats;
    uint256[] internal openSeats;
    uint256[] internal live;
    mapping(address wallet => uint256) internal activeSeatPlusOne;
    uint256 internal seatedWallets;

    Draw[] internal draws;
    uint256 internal head;

    CaseBook[] internal cases;
    uint256[] internal openCases;
    AttemptRef[] internal openAttempts;
    uint256[] internal liveProjects;

    mapping(address wallet => uint256) internal creditOf;
    mapping(address wallet => uint256) internal purse;
    uint256 internal burned;
    uint256 internal poolDonated;

    string public violation;
    uint256 public violations;

    // ---------------------------------------------------------------- small helpers

    function _count(Reach what) internal {
        ++reach[uint256(what)];
    }

    /// @dev Keeps the first message. The invariants and the walks fail when there is one.
    function _flag(string memory message) internal {
        if (violations++ == 0) violation = message;
    }

    function _must(bool condition, string memory message) internal {
        if (!condition) _flag(message);
    }

    function _attemptOf(Project storage p, uint256 index) internal view returns (Attempt storage) {
        return attempts[index][p.current][p.attempt];
    }

    function _busy(SeatBook storage s) internal view returns (bool) {
        return s.reviewing || s.duties > 0;
    }

    function _queueEmpty() internal view returns (bool) {
        return head == draws.length;
    }

    /// @dev Spec 5.1: request times never go down, so only the head matters.
    function _drawsAfter(uint64 time) internal view returns (bool) {
        return _queueEmpty() || draws[head].requestedAt > time;
    }

    function _isOver(Project storage p) internal view returns (bool) {
        return p.state == IMilestoneEscrow.ProjectState.Refundable || p.state == IMilestoneEscrow.ProjectState.Completed;
    }

    function _noDrawRunning(uint32 drawPlusOne) internal view returns (bool) {
        return drawPlusOne == 0 || draws[drawPlusOne - 1].status == FAILED;
    }

    function _foundDraw(uint32 drawPlusOne) internal view returns (bool) {
        return drawPlusOne != 0 && draws[drawPlusOne - 1].status == FOUND;
    }

    function _reviewerSeat(Attempt storage a) internal view returns (uint256) {
        return draws[a.drawPlusOne - 1].picks[0];
    }

    /// @dev Spec 2.6: max(resolvedAt + 2 days, end of the 3 public days).
    function _sealingEnds(CaseBook storage c) internal view returns (uint64) {
        uint64 byDraw = draws[c.drawPlusOne - 1].resolvedAt + 2 days;
        return byDraw > c.publicUntil ? byDraw : c.publicUntil;
    }

    function _jurorIndex(CaseBook storage c, address who) internal view returns (uint256) {
        if (!_foundDraw(c.drawPlusOne)) return 3;
        uint32[] storage picks = draws[c.drawPlusOne - 1].picks;
        for (uint256 i = 0; i < 3; ++i) {
            if (seats[picks[i]].owner == who) return i;
        }
        return 3;
    }

    /// @dev Spec 2.2: creator, funders, and whoever reviewed this milestone from attempt 1 up to `attempt`.
    function _isParty(uint256 index, uint256 milestone, uint256 attempt, address who) internal view returns (bool) {
        if (projects[index].creator == who || contributed[index][who] > 0) return true;
        for (uint256 i = 1; i <= attempt; ++i) {
            Attempt storage a = attempts[index][milestone][i];
            if (_foundDraw(a.drawPlusOne) && seats[_reviewerSeat(a)].owner == who) return true;
        }
        return false;
    }

    // ---------------------------------------------------------------- escrow books

    function _toRefundable(Project storage p, uint8 route) internal {
        p.state = IMilestoneEscrow.ProjectState.Refundable;
        p.route = route;
        p.refundPool = p.raised - p.released;
        _count(Reach(uint256(Reach.Completed) + route));
    }

    function _setResult(Project storage p, uint256 index, IMilestoneEscrow.Result value) internal {
        _must(results[index][p.current][p.attempt] == IMilestoneEscrow.Result.None, "I5 result written twice (books)");
        results[index][p.current][p.attempt] = value;
        _count(Reach(uint256(Reach.ResultReleased) + uint256(value) - 1));
    }

    /// @dev `_end` of spec 5.2.
    function _endAttempt(uint256 index, IMilestoneEscrow.Result value) internal {
        Project storage p = projects[index];
        _setResult(p, index, value);
        if (value == IMilestoneEscrow.Result.Rejected || value == IMilestoneEscrow.Result.ApprovalOverturned) {
            ++p.strikes;
        }
        if (p.strikes == 3) return _toRefundable(p, BY_STRIKES);
        if (p.attempt == 4) return _toRefundable(p, BY_ATTEMPTS);
        p.stage = IMilestoneEscrow.Stage.Working;
        if (clock + 7 days > p.workDeadline) p.workDeadline = clock + 7 days;
    }

    function _bookFinalize(uint256 index) internal {
        Project storage p = projects[index];
        if (!p.approved) return _endAttempt(index, IMilestoneEscrow.Result.Rejected);
        _setResult(p, index, IMilestoneEscrow.Result.Released);
        _must(++releases[index][p.current] == 1, "I6 milestone released twice (books)");
        p.released += amounts[index][p.current];
        p.credit += amounts[index][p.current];
        if (p.current + 1 == p.milestones) {
            p.state = IMilestoneEscrow.ProjectState.Completed;
            _count(Reach.Completed);
            return;
        }
        ++p.current;
        p.attempt = 0;
        p.strikes = 0;
        p.stage = IMilestoneEscrow.Stage.Working;
        p.workDeadline = clock + works[index][p.current];
    }

    function _canFinalize(Project storage p) internal view returns (bool) {
        return p.state == IMilestoneEscrow.ProjectState.Active && p.stage == IMilestoneEscrow.Stage.Held
            && clock > p.stageSince + 3 days;
    }

    function _canExpire(Project storage p) internal view returns (bool) {
        if (p.state == IMilestoneEscrow.ProjectState.Funding) return clock > p.fundingDeadline;
        if (p.state != IMilestoneEscrow.ProjectState.Active) return false;
        if (p.stage == IMilestoneEscrow.Stage.Working) return clock > p.workDeadline;
        if (p.stage == IMilestoneEscrow.Stage.InReview) return clock > p.stageSince + 20 days;
        if (p.stage == IMilestoneEscrow.Stage.Challenged) return clock > p.challengedAt + 10 days;
        return false;
    }

    function _bookExpire(uint256 index) internal {
        Project storage p = projects[index];
        if (p.state == IMilestoneEscrow.ProjectState.Funding) return _toRefundable(p, BY_FUNDING);
        if (p.stage == IMilestoneEscrow.Stage.Working) return _toRefundable(p, BY_WORK);
        _count(p.stage == IMilestoneEscrow.Stage.InReview ? Reach.ExpiredInReview : Reach.ExpiredChallenged);
        _endAttempt(index, IMilestoneEscrow.Result.Undecided);
    }

    // ---------------------------------------------------------------- pool books

    function _credit(address who, uint256 amount) internal {
        creditOf[who] += amount;
    }

    function _bookStake(address who) internal {
        purse[who] -= 240e6;
        if (seats.length > 0 && _ownedBefore(who)) _count(Reach.WalletRejoined);
        openSeats.push(seats.length);
        live.push(seats.length);
        activeSeatPlusOne[who] = seats.length + 1;
        ++seatedWallets;
        SeatBook storage s = seats.push();
        s.owner = who;
        s.maturesAt = clock + 7 days;
        s.balance = 200e6;
        s.reserve = 40e6;
        s.listed = true;
    }

    function _ownedBefore(address who) internal view returns (bool) {
        for (uint256 i = 0; i < seats.length; ++i) {
            if (seats[i].owner == who) return true;
        }
        return false;
    }

    function _canTopUp(address who, uint256 id) internal view returns (bool) {
        if (id >= seats.length) return false;
        SeatBook storage s = seats[id];
        return s.owner == who && !_busy(s) && s.exitAt == 0 && s.balance + s.reserve < 240e6 && _drawsAfter(s.cutAt);
    }

    function _canWithdrawSeat(address who, uint256 id) internal view returns (bool) {
        if (id >= seats.length) return false;
        SeatBook storage s = seats[id];
        return clock >= s.maturesAt && _couldWithdrawIfMature(who, s);
    }

    /// @dev Every condition of a withdrawal except the 7 days since the last deposit.
    function _couldWithdrawIfMature(address who, SeatBook storage s) internal view returns (bool) {
        return
            s.owner == who && !_busy(s) && s.exitAt != 0 && s.balance + uint256(s.reserve) > 0 && _drawsAfter(s.exitAt);
    }

    function _canPrune(uint256 id) internal view returns (bool) {
        if (id >= seats.length) return false;
        SeatBook storage s = seats[id];
        return (s.exitAt != 0 || s.cutAt != 0) && s.listed && _queueEmpty();
    }

    // ---------------------------------------------------------------- draw books

    /// @dev The five conditions of spec 2.2, at the moment of the request. The checks "exitAt >= at" and
    /// "cutAt >= at" can only hold here when the exit or the cut happened in the same second.
    function _eligibleNow(Draw storage d, address challenger, address caller, uint256 id) internal view returns (bool) {
        SeatBook storage s = seats[id];
        if (s.maturesAt > clock) return false;
        if (s.exitAt != 0 && s.exitAt < clock) return false;
        if (s.cutAt != 0 && s.cutAt < clock) return false;
        if (s.owner == challenger || s.owner == caller) return false;
        return !_isParty(d.project, d.milestone, d.attempt, s.owner);
    }

    /// @param challenger,caller Barred from a panel; zero for a reviewer draw.
    function _bookDraw(
        uint8 module,
        uint256 index,
        uint256 milestone,
        uint256 attempt,
        address challenger,
        address caller
    ) internal {
        Draw storage d = draws.push();
        d.module = module;
        d.count = module == BY_COURT ? 3 : 1;
        d.project = index;
        d.milestone = milestone;
        d.attempt = attempt;
        d.requestedAt = clock;
        d.snapshot = uint32(live.length);
        uint256 mask;
        for (uint256 i = 0; i < live.length; ++i) {
            if (!_eligibleNow(d, challenger, caller, live[i])) continue;
            mask |= 1 << i;
            for (uint256 j = 0; j < i; ++j) {
                if (mask >> j & 1 == 1 && seats[live[j]].owner == seats[live[i]].owner) {
                    _flag("I13 two seats of one wallet qualify for one draw");
                }
            }
        }
        d.eligible = mask;
        _count(Reach.DrawWaiting);
        if (module == BY_COORDINATOR) {
            Attempt storage a = attempts[index][milestone][attempt];
            a.requestedAt = clock;
            a.drawPlusOne = uint32(draws.length);
            _must(++a.draws <= 3, "I15 more than 3 draws in one attempt");
            if (a.draws == 3) _count(Reach.ThirdDraw);
        }
    }

    function _pickAt(Draw storage d, uint256 i) internal view returns (uint256) {
        return uint256(keccak256(abi.encode(d.word, i))) % d.snapshot;
    }

    function _failDraw(Draw storage d, Reach why) internal {
        for (uint256 i = 0; i < d.picks.length; ++i) {
            --seats[d.picks[i]].duties;
        }
        delete d.picks;
        d.status = FAILED;
        d.resolvedAt = clock;
        ++head;
        _count(why);
    }

    function _canProcess(uint256 maxTries) internal view returns (bool) {
        if (maxTries == 0 || _queueEmpty()) return false;
        Draw storage d = draws[head];
        return d.snapshot == 0 || d.hasWord || clock > d.requestedAt + 1 days;
    }

    /// @dev Spec 5.1: one pick attempt or one dead draw costs one unit of maxTries.
    function _bookProcess(uint256 maxTries) internal {
        uint256 used;
        while (used < maxTries && !_queueEmpty()) {
            Draw storage d = draws[head];
            if (d.snapshot == 0) {
                _failDraw(d, Reach.DrawFailedEmptyList);
            } else if (!d.hasWord) {
                if (clock <= d.requestedAt + 1 days) return;
                _failDraw(d, Reach.DrawFailedNoWord);
            } else if (clock > d.requestedAt + 3 days) {
                _failDraw(d, Reach.DrawFailedExpired);
            } else {
                _tryPick(d);
            }
            ++used;
        }
        if (!_queueEmpty() && draws[head].tries > 0) _count(Reach.DrawSplitOverCalls);
    }

    function _tryPick(Draw storage d) internal {
        uint256 position = _pickAt(d, d.tries++);
        uint256 id = live[position];
        if (d.eligible >> position & 1 == 1 && !_alreadyPicked(d, id)) {
            SeatBook storage s = seats[id];
            if (d.module == BY_COORDINATOR) {
                if (s.reviewing || s.freedAt >= d.requestedAt) return _failDraw(d, Reach.DrawFailedBusy);
                s.reviewing = true;
            } else {
                ++s.duties;
            }
            d.picks.push(uint32(id));
            if (d.picks.length == d.count) {
                d.status = FOUND;
                d.resolvedAt = clock;
                ++head;
                return _count(Reach.DrawFound);
            }
        }
        if (d.tries == 256) _failDraw(d, Reach.DrawFailedExhausted);
    }

    function _alreadyPicked(Draw storage d, uint256 id) internal view returns (bool) {
        for (uint256 i = 0; i < d.picks.length; ++i) {
            if (seats[d.picks[i]].owner == seats[id].owner) return true;
        }
        return false;
    }

    // ---------------------------------------------------------------- review books

    function _freeReviewer(Attempt storage a) internal {
        SeatBook storage s = seats[_reviewerSeat(a)];
        s.reviewing = false;
        s.freedAt = clock;
    }

    function _closeAttempt(uint256 index, uint256 milestone, uint256 attempt) internal {
        Attempt storage a = attempts[index][milestone][attempt];
        _must(!a.settled, "I12 attempt settled twice (books)");
        a.settled = true;
        --projects[index].open;
        for (uint256 i = 0; i < openAttempts.length; ++i) {
            AttemptRef storage r = openAttempts[i];
            if (r.project == index && r.milestone == milestone && r.attempt == attempt) {
                openAttempts[i] = openAttempts[openAttempts.length - 1];
                openAttempts.pop();
                return;
            }
        }
        _flag("handler: closed an attempt that was not open");
    }

    /// @dev Table "settle theo tinh huong" of spec 5.3.
    function _canSettle(uint256 index, uint256 milestone, uint256 attempt) internal view returns (bool) {
        Attempt storage a = attempts[index][milestone][attempt];
        if (a.submittedAt == 0 || a.settled) return false;
        if (_noDrawRunning(a.drawPlusOne)) return clock > a.submittedAt + 14 days;
        if (!_foundDraw(a.drawPlusOne)) return false;
        if (a.decision == 0) return clock > draws[a.drawPlusOne - 1].resolvedAt + 2 days;
        if (a.challenged && !a.verdictIn) return false;
        return results[index][milestone][attempt] != IMilestoneEscrow.Result.None || _canFinalize(projects[index]);
    }

    function _bookSettle(uint256 index, uint256 milestone, uint256 attempt) internal {
        Attempt storage a = attempts[index][milestone][attempt];
        bool leftOpen = results[index][milestone][attempt] == IMilestoneEscrow.Result.None;
        if (_noDrawRunning(a.drawPlusOne)) {
            _count(Reach.ReviewerNeverDrawn);
            if (leftOpen) _endAttempt(index, IMilestoneEscrow.Result.Undecided);
        } else {
            SeatBook storage s = seats[_reviewerSeat(a)];
            if (a.decision == 0) {
                _count(Reach.ReviewerSilent);
                s.balance -= 40e6;
                if (s.cutAt == 0) s.cutAt = clock;
                burned += 40e6;
                if (leftOpen) _endAttempt(index, IMilestoneEscrow.Result.Undecided);
            } else {
                if (leftOpen) _bookFinalize(index);
                if (!a.overturned) {
                    projects[index].budget -= 20e6;
                    _credit(s.owner, 20e6);
                }
            }
            _freeReviewer(a);
        }
        _closeAttempt(index, milestone, attempt);
    }

    // ---------------------------------------------------------------- court books

    function _canCourtSettle(uint256 id) internal view returns (bool) {
        if (id >= cases.length || cases[id].settled) return false;
        CaseBook storage c = cases[id];
        if (_noDrawRunning(c.drawPlusOne)) return clock > c.challengedAt + 3 days;
        if (!_foundDraw(c.drawPlusOne)) return false;
        return c.reveals == 3 || clock > _sealingEnds(c) + 1 days;
    }

    /// @dev Returns what was really taken from the 40 reserve.
    function _cutJuror(uint256 id, uint96 penalty) internal returns (uint256 taken) {
        SeatBook storage s = seats[id];
        taken = penalty < s.reserve ? penalty : s.reserve;
        if (taken < penalty) _count(Reach.ReserveTooSmall);
        s.reserve -= uint96(taken);
        if (taken > 0 && s.cutAt == 0) s.cutAt = clock;
    }

    /// @dev 0 no majority, 1 upheld, 2 overturned.
    function _verdictOf(CaseBook storage c) internal view returns (uint8) {
        uint256 up;
        uint256 over;
        for (uint256 i = 0; i < 3; ++i) {
            if (c.votes[i] == 1) ++up;
            if (c.votes[i] == 2) ++over;
        }
        return up >= 2 ? 1 : over >= 2 ? 2 : 0;
    }

    /// @dev The money table of spec 2.5.
    function _bookCourtSettle(uint256 id) internal returns (uint8 verdict) {
        CaseBook storage c = cases[id];
        _must(!c.settled, "I12 case settled twice (books)");
        c.settled = true;
        _dropOpenCase(id);
        if (!_foundDraw(c.drawPlusOne)) {
            if (c.drawPlusOne == 0) {
                _credit(c.challenger, 55e6);
                burned += 20e6;
                _count(Reach.UndecidedPanelNeverAsked);
            } else {
                _credit(c.challenger, 75e6);
                _count(Reach.UndecidedPanelDrawFailed);
            }
        } else {
            verdict = _verdictOf(c);
            _payPanel(c, verdict);
        }
        _bookVerdict(c, verdict);
    }

    function _payPanel(CaseBook storage c, uint8 verdict) internal {
        uint32[] storage picks = draws[c.drawPlusOne - 1].picks;
        uint256 taken;
        uint256 winners;
        for (uint256 i = 0; i < 3; ++i) {
            --seats[picks[i]].duties;
            if (c.votes[i] == 0) taken += _cutJuror(picks[i], 40e6);
            else if (verdict != 0 && c.votes[i] != verdict) taken += _cutJuror(picks[i], 20e6);
            else ++winners;
        }
        uint256 each = 15e6;
        if (c.panelCaller != c.challenger) {
            _count(
                verdict == 0
                    ? Reach.StrangerCalledUndecided
                    : verdict == 1 ? Reach.StrangerCalledUpheld : Reach.StrangerCalledOverturned
            );
        }
        if (verdict == 0) {
            _count(Reach.UndecidedBySilence);
            _credit(c.challenger, 75e6);
            each = winners == 0 ? 0 : taken / winners;
            if (each > 15e6) each = 15e6;
            burned += taken - each * winners;
        } else {
            SeatBook storage judged = seats[_reviewerSeat(attempts[c.project][c.milestone][c.attempt])];
            if (verdict == 1) {
                _count(Reach.VerdictUpheld);
                _credit(judged.owner, 75e6 - 15e6 * winners);
                burned += taken;
            } else {
                _count(Reach.VerdictOverturned);
                judged.balance -= 200e6;
                if (judged.cutAt == 0) judged.cutAt = clock;
                _credit(c.challenger, 75e6);
                _credit(c.panelCaller, 40e6);
                burned += 160e6 - 15e6 * winners + taken;
            }
        }
        for (uint256 i = 0; i < 3; ++i) {
            if (c.votes[i] != 0 && (verdict == 0 || c.votes[i] == verdict)) _credit(seats[picks[i]].owner, each);
        }
    }

    function _bookVerdict(CaseBook storage c, uint8 verdict) internal {
        Attempt storage a = attempts[c.project][c.milestone][c.attempt];
        a.verdictIn = true;
        a.overturned = verdict == 2;
        if (results[c.project][c.milestone][c.attempt] != IMilestoneEscrow.Result.None) {
            return _count(Reach.VerdictAfterEscrowLeft);
        }
        Project storage p = projects[c.project];
        if (verdict != 0 && clock == p.challengedAt + 10 days) _count(Reach.VerdictInLastSecond);
        if (verdict != 0 && clock > p.challengedAt + 10 days) _count(Reach.VerdictTooLate);
        if (verdict == 0 || clock > p.challengedAt + 10 days) {
            _endAttempt(c.project, IMilestoneEscrow.Result.Undecided);
        } else if (p.approved) {
            if (verdict == 1) p.stage = IMilestoneEscrow.Stage.Held;
            else _endAttempt(c.project, IMilestoneEscrow.Result.ApprovalOverturned);
        } else {
            _endAttempt(
                c.project, verdict == 1 ? IMilestoneEscrow.Result.Rejected : IMilestoneEscrow.Result.RejectionOverturned
            );
        }
    }

    function _dropOpenCase(uint256 id) internal {
        for (uint256 i = 0; i < openCases.length; ++i) {
            if (openCases[i] == id) {
                openCases[i] = openCases[openCases.length - 1];
                openCases.pop();
                return;
            }
        }
        _flag("handler: closed a case that was not open");
    }

    // ---------------------------------------------------------------- deadlines of spec 2.6

    /// @dev The smallest known deadline that is not before `from`; type(uint64).max when there is none.
    function _nextDeadline(uint64 from) internal view returns (uint64 best) {
        best = type(uint64).max;
        for (uint256 i = 0; i < liveProjects.length; ++i) {
            Project storage p = projects[liveProjects[i]];
            if (p.state == IMilestoneEscrow.ProjectState.Funding) best = _closer(best, p.fundingDeadline, from);
            if (p.state != IMilestoneEscrow.ProjectState.Active) continue;
            if (p.stage == IMilestoneEscrow.Stage.Working) best = _closer(best, p.workDeadline, from);
            if (p.stage == IMilestoneEscrow.Stage.InReview) best = _closer(best, p.stageSince + 20 days, from);
            if (p.stage == IMilestoneEscrow.Stage.Held) best = _closer(best, p.stageSince + 3 days, from);
            if (p.stage == IMilestoneEscrow.Stage.Challenged) best = _closer(best, p.challengedAt + 10 days, from);
        }
        for (uint256 i = 0; i < openAttempts.length; ++i) {
            AttemptRef storage r = openAttempts[i];
            Attempt storage a = attempts[r.project][r.milestone][r.attempt];
            if (_noDrawRunning(a.drawPlusOne)) {
                best = _closer(best, a.submittedAt + 14 days, from);
                if (a.requestedAt != 0) best = _closer(best, a.requestedAt + 6 days, from);
            } else if (_foundDraw(a.drawPlusOne) && a.decision == 0) {
                best = _closer(best, draws[a.drawPlusOne - 1].resolvedAt + 2 days, from);
            }
        }
        for (uint256 i = 0; i < openCases.length; ++i) {
            CaseBook storage c = cases[openCases[i]];
            if (_noDrawRunning(c.drawPlusOne)) {
                best = _closer(best, c.challengedAt + 3 days, from);
            } else if (_foundDraw(c.drawPlusOne)) {
                best = _closer(best, _sealingEnds(c), from);
                best = _closer(best, _sealingEnds(c) + 1 days, from);
            }
        }
        if (!_queueEmpty()) {
            best = _closer(best, draws[head].requestedAt + 1 days, from);
            best = _closer(best, draws[head].requestedAt + 3 days, from);
        }
    }

    function _closer(uint64 best, uint64 candidate, uint64 from) private pure returns (uint64) {
        return candidate >= from && candidate < best ? candidate : best;
    }

    /// @dev Spec 2.6: the latest second at which the project is over if nobody but passers-by acts from now on.
    function _latestEnd(uint256 index) internal view returns (uint256) {
        Project storage p = projects[index];
        if (_isOver(p)) return clock;
        if (p.state == IMilestoneEscrow.ProjectState.Funding) return _notPast(p.fundingDeadline);
        if (p.stage == IMilestoneEscrow.Stage.Working) return _notPast(p.workDeadline);
        if (p.stage == IMilestoneEscrow.Stage.InReview) return _afterRetry(p, _notPast(p.stageSince + 20 days));
        if (p.stage == IMilestoneEscrow.Stage.Challenged) {
            uint256 leaves = _notPast(p.challengedAt + 10 days);
            uint256 retry = _afterRetry(p, leaves);
            uint256 paid = _afterRelease(p, index, leaves);
            return p.approved && paid > retry ? paid : retry;
        }
        uint256 decided = _notPast(p.stageSince + 3 days);
        return p.approved ? _afterRelease(p, index, decided) : _afterRetry(p, decided);
    }

    function _notPast(uint64 deadline) private view returns (uint256) {
        return clock > deadline ? clock : uint256(deadline) + 1;
    }

    function _afterRetry(Project storage p, uint256 from) private view returns (uint256) {
        return (from + 7 days > p.workDeadline ? from + 7 days : p.workDeadline) + 1;
    }

    function _afterRelease(Project storage p, uint256 index, uint256 from) private view returns (uint256) {
        return p.current + 1 == p.milestones ? from : from + works[index][p.current + 1] + 1;
    }
}
