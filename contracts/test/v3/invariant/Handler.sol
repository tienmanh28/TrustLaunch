// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {Checks} from "./Checks.sol";

/// @notice Chooses what happens next. 20 wallets: 0 creates projects and owns a seat, 1 creates projects without a
/// seat, 2 and 3 fund projects and own seats, 4 and 5 only fund, 6 to 19 own seats.
contract Handler is Checks {
    // What the people of a project are like. The character of one attempt does not change between two steps, so a
    // person who will be silent stays silent until the deadline.
    uint8 internal constant GOOD = 0;
    uint8 internal constant DISPUTED = 1;
    uint8 internal constant BAD = 2;
    uint8 internal constant SLEEPY = 3;

    uint256 internal immutable SALT;
    /// @dev A small quarrelsome group: 10 wallets with a seat, five projects, no friendly people. The same seats get
    /// several jobs at once, and draws often find nobody.
    bool internal immutable CROWDED;

    modifier step_() {
        vm.warp(clock);
        _;
        _observe();
    }

    constructor(uint256 salt, bool crowded) {
        SALT = salt;
        CROWDED = crowded;
        _deploy();
        clock = uint64(_now());
        for (uint256 i = 0; i < WALLETS; ++i) {
            wallets[i] = address(uint160(0xB0000 + i));
            vmx.deal(wallets[i], 1_000_000 ether);
            vm.prank(wallets[i]);
            token.approve(address(pool), type(uint256).max);
            if (_wantsSeat(i)) _doStake(wallets[i]);
        }
        // createProject needs 8 wallets with a seat but not mature ones; the first draws do need mature ones.
        clock += 7 days;
        vm.warp(clock);
        _doCreate(wallets[0], 1, crowded ? SLEEPY : GOOD, Flaw.None, _hash(1));
        _doCreate(wallets[1], 2, DISPUTED, Flaw.None, _hash(2));
        _doCreate(wallets[0], 5, crowded ? DISPUTED : GOOD, Flaw.None, _hash(3));
        if (crowded) {
            _doCreate(wallets[1], 2, SLEEPY, Flaw.None, _hash(4));
            _doCreate(wallets[1], 5, DISPUTED, Flaw.None, _hash(5));
        }
        _observe();
    }

    function _wantsSeat(uint256 i) internal view returns (bool) {
        return i != 1 && i != 4 && i != 5 && (!CROWDED || i < 14);
    }

    function _hash(uint256 value) internal view returns (uint256) {
        return uint256(keccak256(abi.encode(SALT, value)));
    }

    /// @dev Percent roll that stays the same for one attempt and one question.
    function _roll(uint256 index, uint256 attempt, string memory question) internal view returns (uint256) {
        return uint256(keccak256(abi.encode(SALT, index, projects[index].current, attempt, question))) % 100;
    }

    function _wallet(uint256 seed) internal view returns (address) {
        return wallets[(seed >> 40) % WALLETS];
    }

    // ---------------------------------------------------------------- entry points of the campaign

    /// @notice Someone does the next useful thing, or time moves to the next deadline when nobody wants anything.
    function progress(uint256 seed) public step_ {
        seed = uint256(keccak256(abi.encode(seed)));
        uint256 start = seed >> 8;
        for (uint256 k = 0; k < 4; ++k) {
            uint256 what = (start + k) % 4;
            if (what == 0 && _driveDraws(seed)) return;
            if (what == 1 && _driveAttempts(seed)) return;
            if (what == 2 && _driveCases(seed)) return;
            if (what == 3 && _driveProjects(seed)) return;
        }
        _moveTime(seed);
    }

    /// @notice Money leaves, seats leave, come back and are filled up again.
    function maintain(uint256 seed) public step_ {
        seed = uint256(keccak256(abi.encode(seed, "maintain")));
        uint256 kind = seed % 10;
        address who = _wallet(seed);
        if (kind < 2) return _repairSeat(seed >> 80);
        if (kind == 2) return _doClaim(who);
        if (kind == 3 && activeSeatPlusOne[who] != 0) return _doExit(who, activeSeatPlusOne[who] - 1);
        if (kind == 4) return _doPrune(who, openSeats[(seed >> 80) % openSeats.length]);
        if (kind == 5) return _doDonate(seed >> 80);
        if (kind == 6 && (seed >> 80) % 8 == 0) return _exodus(who);
        _cleanUp(seed >> 80);
    }

    /// @notice A call that is wrong most of the time: wrong person, wrong time, wrong number.
    function misbehave(uint256 seed) public step_ {
        seed = uint256(keccak256(abi.encode(seed, "misbehave")));
        uint256 kind = seed % 26;
        Wrong memory w;
        w.index = liveProjects[(seed >> 8) % liveProjects.length];
        Project storage p = projects[w.index];
        w.milestone = p.current;
        w.attempt = (seed >> 16) % 3 == 0 ? (seed >> 20) % 6 : p.attempt;
        // Often the right person at the wrong time, otherwise anybody.
        w.who = (seed >> 24) % 3 == 0 ? p.creator : _wallet(seed);
        w.value = (seed >> 32) % 3 == 0 ? 0 : (seed >> 32) % 3 == 1 ? DRAW_ETH : DRAW_PRICE - 1;
        w.small = uint8((seed >> 72) % 4);
        w.bad = (seed >> 80) % 4 == 0;
        if (kind < 7) return _wrongReview(w, kind);
        if (kind < 13) return _wrongAppeal(w, kind, (seed >> 64) % (cases.length + 1));
        if (kind < 18) return _wrongEscrow(w, kind, 1 + (seed >> 90) % 50e6);
        if (kind < 23) return _wrongPool(w, kind, (seed >> 56) % (seats.length + 1));
        if (kind == 23) return _miscreate(seed >> 90);
        if (kind == 24) return _doStake(wallets[6 + (seed >> 90) % 14]);
        _doIntrude(seed >> 90);
    }

    struct Wrong {
        uint256 index;
        uint256 milestone;
        uint256 attempt;
        address who;
        uint256 value;
        uint8 small;
        bool bad;
    }

    function _wrongReview(Wrong memory w, uint256 kind) private {
        Project storage p = projects[w.index];
        if (kind == 0) return _doSubmit(w.index, w.who, w.bad ? w.milestone + 1 : w.milestone, w.value, false);
        if (kind == 1) return _doSubmit(w.index, p.creator, w.milestone, w.value, w.bad);
        if (kind == 2) return _doRequestReviewer(w.index, w.milestone, w.attempt, w.who, w.value);
        if (kind == 3) return _doDecide(w.index, w.milestone, w.attempt, w.who, w.small, w.bad);
        if (kind == 4) return _misdecide(w.index, w.milestone, p.attempt, w.small, w.bad);
        if (kind == 5) return _doSettle(w.index, w.milestone, w.attempt, w.who);
        _doCloseBudget(w.index, w.who);
    }

    function _wrongAppeal(Wrong memory w, uint256 kind, uint256 id) private {
        if (kind == 7) return _doChallenge(w.index, w.milestone, w.who, w.value, w.bad);
        if (kind == 8) return _doRequestPanel(id, w.who, w.value);
        if (kind == 9) return _doAddEvidence(id, w.who, w.bad);
        if (kind == 10) return _doCommit(id, w.who, 1 + w.small % 2, w.bad);
        if (kind == 11) return _doReveal(id, w.who, w.small);
        _doCourtSettle(id, w.who);
    }

    function _wrongEscrow(Wrong memory w, uint256 kind, uint256 amount) private {
        if (kind == 13) return _doFinalize(w.index, w.who);
        if (kind == 14) return _doExpire(w.index, w.who);
        if (kind == 15) return _doWithdraw(w.index, w.who);
        if (kind == 16) return _doRefund(w.index, w.who);
        _doContribute(w.index, w.who, w.bad ? 0 : amount);
    }

    function _wrongPool(Wrong memory w, uint256 kind, uint256 id) private {
        if (kind == 18) return _doTopUp(w.who, id);
        if (kind == 19) return _doExit(w.who, id);
        if (kind == 20) return _doWithdrawSeat(w.who, id);
        if (kind == 21) return _doPrune(w.who, id);
        _doProcess(w.who, w.small);
    }

    /// @notice Time stops exactly at the next deadline, one second after it, or anywhere before it.
    function warp(uint256 seed) public step_ {
        _moveTime(uint256(keccak256(abi.encode(seed, "warp"))));
    }

    /// @notice The word provider is fine, silent, or refuses every request.
    function setWrapper(uint256 seed) public step_ {
        uint256 kind = uint256(keccak256(abi.encode(seed, "wrapper"))) % 8;
        wrapperBroken = kind == 0;
        wrapperSilent = kind == 1;
        wrapper.setBroken(wrapperBroken);
    }

    /// @notice A word for any request: the first one, a second one, one that comes too late, or none known.
    function answer(uint256 seed) public step_ {
        seed = uint256(keccak256(abi.encode(seed, "answer")));
        if (draws.length == 0) return;
        uint256 back = (seed >> 8) % 4;
        if (back >= draws.length) back = 0;
        _doAnswer(draws.length - 1 - back, seed);
    }

    /// @notice I10 and I11, each tried on a copy of the state. They cost the most, so a third of the calls only
    /// moves time.
    function inspect(uint256 seed) public step_ {
        uint256 kind = uint256(keccak256(abi.encode(seed, "inspect"))) % 3;
        if (kind == 0) _windDown(seed);
        if (kind == 1) _probeAround(seed);
        if (kind == 2) _moveTime(seed);
    }

    /// @notice One step of a long walk, with the weights that reach deep states.
    function step(uint256 seed) external {
        uint256 kind = seed % 200;
        seed >>= 16;
        if (kind < 128) return progress(seed);
        if (kind < 146) return maintain(seed);
        if (kind < 180) return misbehave(seed);
        if (kind < 184) return warp(seed);
        if (kind < 188) return setWrapper(seed);
        if (kind < 192) return answer(seed);
        inspect(seed);
    }

    // ---------------------------------------------------------------- time

    function _moveTime(uint256 seed) internal {
        uint64 next = _nextDeadline(clock);
        if (next == type(uint64).max) clock += uint64(1 + (seed >> 16) % 2 days);
        else if (next == clock) ++clock;
        else if (seed % 8 == 0) clock += uint64((seed >> 16) % (next - clock));
        else clock = next;
        vm.warp(clock);
    }

    // ---------------------------------------------------------------- the people

    function _driveDraws(uint256 seed) internal returns (bool) {
        if (_queueEmpty()) return false;
        Draw storage d = draws[head];
        if (!d.hasWord && !wrapperSilent && d.snapshot > 0 && clock <= d.requestedAt + 1 days) {
            _doAnswer(head, seed);
            return true;
        }
        // A word sometimes waits for days before anyone processes it: then the draw expires.
        bool forgotten = uint256(keccak256(abi.encode(SALT, head))) % 25 == 0;
        if (forgotten && clock <= d.requestedAt + 3 days) return false;
        if (!_canProcess(1)) return false;
        _doProcess(_wallet(seed), seed % 3 == 0 ? 1 + (seed >> 8) % 4 : 256);
        return true;
    }

    function _driveAttempts(uint256 seed) internal returns (bool) {
        for (uint256 k = 0; k < openAttempts.length; ++k) {
            AttemptRef memory r = openAttempts[(seed + k) % openAttempts.length];
            if (_driveAttempt(r, seed)) return true;
        }
        return false;
    }

    function _driveAttempt(AttemptRef memory r, uint256 seed) private returns (bool) {
        Attempt storage a = attempts[r.project][r.milestone][r.attempt];
        uint256 mood = projects[r.project].mood;
        if (_canSettle(r.project, r.milestone, r.attempt)) {
            // Sometimes nobody calls it, until the escrow gives up by itself.
            bool late = _roll(r.project, r.attempt, "late settle") < 20 && !_escrowLeft(r);
            if (late) return false;
            _doSettle(r.project, r.milestone, r.attempt, _wallet(seed));
            return true;
        }
        if (_noDrawRunning(a.drawPlusOne)) {
            if (!_canRequestReviewer(r.project, r.milestone, r.attempt)) return false;
            // People do try while the wrapper is down; the call must fail and change nothing.
            if (wrapperBroken && seed % 4 != 0) return false;
            if (_roll(r.project, r.attempt, "nobody asks") < (mood == SLEEPY ? 25 : 3)) return false;
            _doRequestReviewer(r.project, r.milestone, r.attempt, _wallet(seed), DRAW_ETH);
            return true;
        }
        if (!_foundDraw(a.drawPlusOne) || a.decision != 0) return false;
        address who = seats[_reviewerSeat(a)].owner;
        if (!_canDecide(r.project, r.milestone, r.attempt, who)) return false;
        uint256 roll = _roll(r.project, r.attempt, "decision");
        uint8 decision;
        if (mood == GOOD) decision = roll < 92 ? APPROVED : REJECTED;
        if (mood == DISPUTED) decision = roll < 50 ? APPROVED : roll < 95 ? REJECTED : UNAVAILABLE;
        if (mood == BAD) decision = roll < 8 ? APPROVED : REJECTED;
        if (mood == SLEEPY) decision = roll < 15 ? APPROVED : roll < 25 ? REJECTED : roll < 55 ? UNAVAILABLE : 0;
        if (decision == 0) return false;
        _doDecide(r.project, r.milestone, r.attempt, who, decision, false);
        return true;
    }

    function _escrowLeft(AttemptRef memory r) private view returns (bool) {
        return results[r.project][r.milestone][r.attempt] != IMilestoneEscrow.Result.None;
    }

    function _driveCases(uint256 seed) internal returns (bool) {
        for (uint256 k = 0; k < openCases.length; ++k) {
            if (_driveCase(openCases[(seed + k) % openCases.length], seed)) return true;
        }
        return false;
    }

    function _driveCase(uint256 id, uint256 seed) private returns (bool) {
        CaseBook storage c = cases[id];
        uint256 roll = _caseRoll(id);
        if (_canCourtSettle(id)) {
            bool left = results[c.project][c.milestone][c.attempt] != IMilestoneEscrow.Result.None;
            // Nobody settles in time. Some of these are settled in the very last second of the 10 days, some one second
            // or more after it, and for the others the escrow gives up first.
            uint64 limit = c.challengedAt + 10 days;
            if (roll < 27 && !left && clock < (roll < 7 ? limit : limit + 1)) return false;
            if (roll >= 20 && roll < 27 && !left) return false;
            _doCourtSettle(id, _wallet(seed));
            return true;
        }
        if (_canRequestPanel(id)) {
            if (wrapperBroken || roll >= 90) return false;
            _doRequestPanel(id, _wallet(seed), DRAW_ETH);
            return true;
        }
        if (!_foundDraw(c.drawPlusOne)) return false;
        for (uint256 j = 0; j < 3; ++j) {
            address who = seats[draws[c.drawPlusOne - 1].picks[j]].owner;
            uint8 vote = _voteOf(id, j);
            if (_canCommit(id, who) && vote != 0) {
                _doCommit(id, who, vote, false);
                return true;
            }
            bool forgets = uint256(keccak256(abi.encode(SALT, id, j, "open"))) % 12 == 0;
            if (c.sealedIn[j] && !forgets && _canReveal(id, who, c.intent[j])) {
                _doReveal(id, who, c.intent[j]);
                return true;
            }
        }
        return false;
    }

    function _caseRoll(uint256 id) private view returns (uint256) {
        return uint256(keccak256(abi.encode(SALT, id, "case"))) % 100;
    }

    /// @dev The case of this project is one that the court settles after the 10 days, before anybody calls expire.
    function _courtComesFirst(uint256 index) private view returns (bool) {
        for (uint256 i = 0; i < openCases.length; ++i) {
            uint256 roll = _caseRoll(openCases[i]);
            if (cases[openCases[i]].project == index && roll >= 7 && roll < 20 && _canCourtSettle(openCases[i])) {
                return projects[index].stage == IMilestoneEscrow.Stage.Challenged;
            }
        }
        return false;
    }

    function _voteOf(uint256 id, uint256 juror) private view returns (uint8) {
        uint256 roll = uint256(keccak256(abi.encode(SALT, id, juror, "vote"))) % 100;
        uint256 mood = projects[cases[id].project].mood;
        if (mood == SLEEPY) return roll < 50 ? 0 : roll < 75 ? 1 : 2;
        if (mood == GOOD) return roll < 5 ? 0 : roll < 80 ? 1 : 2;
        return roll < 10 ? 0 : roll < 50 ? 1 : 2;
    }

    function _driveProjects(uint256 seed) internal returns (bool) {
        uint256 count = liveProjects.length;
        for (uint256 k = 0; k < count; ++k) {
            uint256 index = liveProjects[(seed + k) % count];
            if (_driveProject(index, seed)) return true;
        }
        return false;
    }

    function _driveProject(uint256 index, uint256 seed) private returns (bool) {
        Project storage p = projects[index];
        if (_isOver(p)) return _close(index, seed);
        if (_canExpire(p) && !_courtComesFirst(index)) {
            _doExpire(index, _wallet(seed));
            return true;
        }
        if (p.state == IMilestoneEscrow.ProjectState.Funding) return _driveFunding(index, seed);
        uint256 roll = _roll(index, p.attempt, "creator");
        if (p.stage == IMilestoneEscrow.Stage.Working) {
            uint256 gone = p.mood == SLEEPY ? 12 : 3;
            if (roll < gone) return false;
            _doSubmit(index, p.creator, p.current, wrapperBroken ? 0 : DRAW_ETH, false);
            return true;
        }
        if (p.stage != IMilestoneEscrow.Stage.Held) return false;
        if (_wantsAppeal(index)) {
            // One in three waits for the last second, which is the worst case for the time limits.
            if (_roll(index, p.attempt, "last second") < 33 && clock < p.stageSince + 3 days) return false;
            uint256 value = wrapperBroken || roll % 2 == 0 ? 0 : DRAW_ETH;
            _doChallenge(index, p.current, _challengerOf(index, seed), value, false);
            return true;
        }
        if (!p.approved && p.strikes < 2 && p.attempt < 4 && roll % 3 == 0) {
            _doSubmit(index, p.creator, p.current, wrapperBroken ? 0 : DRAW_ETH, false);
            return true;
        }
        if (!_canFinalize(p)) return false;
        _doFinalize(index, _wallet(seed));
        return true;
    }

    function _driveFunding(uint256 index, uint256 seed) private returns (bool) {
        Project storage p = projects[index];
        bool fails = _roll(index, 0, "funding") < (p.mood == SLEEPY ? 40 : 5);
        if (fails && p.raised > 0) return false;
        // Funders 2 and 3 also own seats: they must never judge this project.
        address who = wallets[2 + (seed >> 30) % 4];
        uint256 amount = fails || (seed >> 50) % 2 == 0 ? 1 + (seed >> 60) % 90e6 : p.goal;
        _doContribute(index, who, amount);
        return true;
    }

    function _wantsAppeal(uint256 index) private view returns (bool) {
        Project storage p = projects[index];
        if (p.challengedAt != 0 || clock > p.stageSince + 3 days) return false;
        uint256 roll = _roll(index, p.attempt, "appeal");
        return roll < (p.mood == GOOD ? 12 : p.mood == DISPUTED ? 65 : p.mood == BAD ? 25 : 60);
    }

    function _challengerOf(uint256 index, uint256 seed) private view returns (address who) {
        Project storage p = projects[index];
        if (!p.approved) return p.creator;
        for (uint256 i = 0; i < WALLETS; ++i) {
            who = wallets[((seed >> 40) + i) % WALLETS];
            if (_canChallenge(index, p.current, who)) return who;
        }
        revert("handler: nobody can challenge");
    }

    // ---------------------------------------------------------------- end of a project

    /// @dev Takes the money out one call at a time. When nothing is left, a new project takes the place.
    function _close(uint256 index, uint256 seed) private returns (bool) {
        Project storage p = projects[index];
        if (p.credit > 0) {
            _doWithdraw(index, p.creator);
            return true;
        }
        if (p.shares > 0 && p.state == IMilestoneEscrow.ProjectState.Refundable) {
            for (uint256 i = 0; i < funders[index].length; ++i) {
                address who = funders[index][i];
                if (shareOf[index][who] == 0) continue;
                _doRefund(index, who);
                return true;
            }
        }
        if (p.open > 0) return false;
        if (p.budget > 0) {
            _doCloseBudget(index, _wallet(seed));
            return true;
        }
        if (seatedWallets < 8) return false; // The next project could not be created yet.
        _archive(index);
        // 1, 2 and 5 milestones and all four moods, each combination in turn.
        uint256 next = projects.length;
        uint8 size = next % 3 == 0 ? 1 : next % 3 == 1 ? 2 : 5;
        _doCreate(wallets[seed % 2], size, _nextMood(next), Flaw.None, seed);
        return true;
    }

    function _nextMood(uint256 next) private view returns (uint8) {
        if (CROWDED) return next % 2 == 0 ? DISPUTED : SLEEPY;
        return uint8(next % 4);
    }

    function _archive(uint256 index) private {
        Project storage p = projects[index];
        _must(p.withdrawn + p.refunded == p.raised, "I6 paid out sum is not the raised sum");
        _must(token.balanceOf(address(p.escrow)) == p.donated, "I6 money left in a finished escrow");
        p.archived = true;
        _count(Reach.ProjectArchived);
        for (uint256 i = 0; i < liveProjects.length; ++i) {
            if (liveProjects[i] != index) continue;
            liveProjects[i] = liveProjects[liveProjects.length - 1];
            liveProjects.pop();
            return;
        }
    }

    // ---------------------------------------------------------------- seats

    /// @dev The owner of a cut seat fills it up; the owner of a leaving seat takes the money.
    function _repairSeat(uint256 seed) private {
        for (uint256 k = 0; k < openSeats.length; ++k) {
            uint256 id = openSeats[(seed + k) % openSeats.length];
            address who = seats[id].owner;
            if (_canTopUp(who, id)) return _doTopUp(who, id);
            if (_canWithdrawSeat(who, id)) return _doWithdrawSeat(who, id);
        }
        // Nothing to repair: an owner in a hurry asks for a young deposit back and is refused.
        for (uint256 id = 0; id < seats.length; ++id) {
            if (_couldWithdrawIfMature(seats[id].owner, seats[id])) return _doWithdrawSeat(seats[id].owner, id);
        }
    }

    function _cleanUp(uint256 seed) private {
        for (uint256 k = 0; k < openSeats.length; ++k) {
            uint256 id = openSeats[(seed + k) % openSeats.length];
            if (_canWithdrawSeat(seats[id].owner, id)) return _doWithdrawSeat(seats[id].owner, id);
            if (seats[id].exitAt != 0 && _canPrune(id)) return _doPrune(_wallet(seed), id);
        }
        for (uint256 i = 0; i < WALLETS; ++i) {
            if (!_wantsSeat(i) || activeSeatPlusOne[wallets[i]] != 0) continue;
            _doStake(wallets[i]);
            if (seed % 8 != 0) return;
            // Changes its mind at once: may leave, but not with the money yet.
            uint256 id = seats.length - 1;
            _doExit(wallets[i], id);
            return _doWithdrawSeat(wallets[i], id);
        }
        for (uint256 i = 0; i < WALLETS; ++i) {
            if (creditOf[wallets[i]] > 0) return _doClaim(wallets[i]);
        }
    }

    /// @dev Everybody asks to leave in the same second and the draw list is emptied, busy seats included.
    function _exodus(address who) private {
        if (!_queueEmpty()) return;
        for (uint256 i = 0; i < WALLETS; ++i) {
            if (activeSeatPlusOne[wallets[i]] != 0) _doExit(wallets[i], activeSeatPlusOne[wallets[i]] - 1);
        }
        while (live.length > 0) _doPrune(who, live[live.length - 1]);
    }

    // ---------------------------------------------------------------- wrong on purpose

    /// @dev The right reviewer, but maybe too late, twice, or with a bad report.
    function _misdecide(uint256 index, uint256 m, uint256 a, uint8 decision, bool bad) private {
        Attempt storage b = attempts[index][m][a];
        if (!_foundDraw(b.drawPlusOne)) return _doDecide(index, m, a, wallets[7], decision, bad);
        _doDecide(index, m, a, seats[_reviewerSeat(b)].owner, decision, bad);
    }

    function _miscreate(uint256 seed) private {
        Flaw flaw = Flaw(1 + seed % 5);
        // A slug is only used up for the wallet that used it.
        address who = flaw == Flaw.UsedSlug ? projects[projects.length - 1].creator : wallets[1];
        _doCreate(who, uint8(1 + (seed >> 8) % 4), GOOD, flaw, seed >> 16);
    }

    // ---------------------------------------------------------------- I10

    /// @dev Nobody with a role acts any more and no request for a word works. Strangers press the public buttons,
    /// each one as soon as it works. Every project must be over by the time spec 2.6 gives, and all money must be
    /// claimable. Then the state goes back, and only a violation is carried over.
    function _windDown(uint256 seed) internal {
        uint256 before = violations;
        uint256 mark = vmx.snapshotState();
        uint256 count = liveProjects.length;
        uint256[] memory limits = new uint256[](count);
        bool[] memory over = new bool[](count);
        for (uint256 i = 0; i < count; ++i) {
            limits[i] = _latestEnd(liveProjects[i]);
            over[i] = _isOver(projects[liveProjects[i]]);
        }
        wrapperBroken = true;
        wrapper.setBroken(true);
        address passerBy = address(0x9A55E7);
        uint256 rounds;
        while (_strangerActs(passerBy, seed)) {
            _observe();
            for (uint256 i = 0; i < count; ++i) {
                if (over[i] || !_isOver(projects[liveProjects[i]])) continue;
                over[i] = true;
                _must(clock <= limits[i], "I10 project ended later than spec 2.6 allows");
            }
            if (++rounds > 400) break;
        }
        for (uint256 i = 0; i < count; ++i) {
            _must(over[i], "I10 project did not end");
        }
        _must(openAttempts.length == 0 && openCases.length == 0 && _queueEmpty(), "I10 work left that nobody can close");
        _everyoneLeaves();
        string memory text = problem();
        string memory first = violations > before ? violation : bytes(text).length > 0 ? text : "";
        _must(vmx.revertToState(mark), "handler: snapshot lost");
        vm.warp(clock);
        if (bytes(first).length > 0) _flag(string.concat("wind down: ", first));
        _count(Reach.WindDown);
    }

    /// @return Whether something happened, a call or a step in time.
    function _strangerActs(address who, uint256 seed) private returns (bool) {
        if (_canProcess(256)) {
            _doProcess(who, 256);
            return true;
        }
        bool escrowFirst = seed % 2 == 0;
        if (escrowFirst && _strangerOnEscrows(who)) return true;
        for (uint256 i = 0; i < openCases.length; ++i) {
            if (!_canCourtSettle(openCases[i])) continue;
            _doCourtSettle(openCases[i], who);
            return true;
        }
        for (uint256 i = 0; i < openAttempts.length; ++i) {
            AttemptRef memory r = openAttempts[i];
            if (!_canSettle(r.project, r.milestone, r.attempt)) continue;
            _doSettle(r.project, r.milestone, r.attempt, who);
            return true;
        }
        if (!escrowFirst && _strangerOnEscrows(who)) return true;
        uint64 next = _nextDeadline(clock);
        if (next == type(uint64).max) return false;
        clock = next + 1;
        vm.warp(clock);
        return true;
    }

    function _strangerOnEscrows(address who) private returns (bool) {
        for (uint256 i = 0; i < liveProjects.length; ++i) {
            Project storage p = projects[liveProjects[i]];
            if (_canExpire(p)) {
                _doExpire(liveProjects[i], who);
                return true;
            }
            if (_canFinalize(p)) {
                _doFinalize(liveProjects[i], who);
                return true;
            }
        }
        return false;
    }

    function _everyoneLeaves() private {
        for (uint256 i = 0; i < liveProjects.length; ++i) {
            uint256 index = liveProjects[i];
            Project storage p = projects[index];
            if (p.credit > 0) _doWithdraw(index, p.creator);
            if (p.budget > 0) _doCloseBudget(index, wallets[5]);
            if (p.state == IMilestoneEscrow.ProjectState.Refundable) {
                for (uint256 j = 0; j < funders[index].length; ++j) {
                    if (shareOf[index][funders[index][j]] > 0) _doRefund(index, funders[index][j]);
                }
            }
            _must(p.withdrawn + p.refunded == p.raised, "I6 paid out sum is not the raised sum");
            _must(token.balanceOf(address(p.escrow)) == p.donated, "I6 money left in a finished escrow");
        }
        for (uint256 i = openSeats.length; i > 0; --i) {
            uint256 id = openSeats[i - 1];
            address who = seats[id].owner;
            if (seats[id].exitAt == 0) _doExit(who, id);
        }
        // Nobody waits longer than 7 days after the last deposit, and the last seat leaves in the first second it may.
        uint64 lastSeat = clock;
        for (uint256 i = 0; i < openSeats.length; ++i) {
            SeatBook storage s = seats[openSeats[i]];
            if (s.balance + uint256(s.reserve) > 0 && s.maturesAt > lastSeat) lastSeat = s.maturesAt;
        }
        _must(lastSeat <= clock + 7 days, "a deposit is locked for more than 7 days");
        clock = lastSeat;
        vm.warp(clock);
        for (uint256 i = openSeats.length; i > 0; --i) {
            uint256 id = openSeats[i - 1];
            if (seats[id].balance + uint256(seats[id].reserve) > 0) _doWithdrawSeat(seats[id].owner, id);
        }
        for (uint256 i = 0; i < WALLETS; ++i) {
            if (creditOf[wallets[i]] > 0) _doClaim(wallets[i]);
        }
        _must(token.balanceOf(address(pool)) == poolDonated, "I2 money left in an empty pool");
    }

    // ---------------------------------------------------------------- I11

    struct Trial {
        uint256 exits;
        uint256 moves;
        bytes32 outcome;
        string lastExit;
        string lastMove;
    }

    /// @dev Now, exactly at the next deadline, and one second later.
    function _probeAround(uint256 seed) internal {
        uint256 before = violations;
        uint256 mark = vmx.snapshotState();
        uint256 open;
        uint64 next = _nextDeadline(clock);
        for (uint256 second = 0; second < 3; ++second) {
            if (second == 1 && next != type(uint64).max) clock = next;
            if (second == 2) ++clock;
            vm.warp(clock);
            uint256 shift = seed % liveProjects.length;
            for (uint256 i = 0; i < 2; ++i) {
                open += _probe(liveProjects[(shift + i) % liveProjects.length]);
            }
        }
        string memory first = violations > before ? violation : "";
        _must(vmx.revertToState(mark), "handler: snapshot lost");
        vm.warp(clock);
        if (bytes(first).length > 0) _flag(first);
        for (uint256 i = 0; i < open; ++i) {
            _count(Reach.ExclusiveProbe);
        }
    }

    /// @dev Tries, at this very second and each on its own copy of the state, every exit and every move of a person
    /// for the open attempt. An exit takes a right away, so no such move may work in the same second, and two exits
    /// may only work together when they give the same outcome.
    function _probe(uint256 index) internal returns (uint256) {
        Project storage p = projects[index];
        Trial memory t;
        uint256 m = p.current;
        uint256 a = p.attempt;
        _tryExit(t, index, address(p.escrow), abi.encodeCall(IMilestoneEscrow.expire, ()), "expire");
        _tryExit(t, index, address(p.escrow), abi.encodeCall(IMilestoneEscrow.finalize, ()), "finalize");
        if (p.state == IMilestoneEscrow.ProjectState.Funding) {
            bytes memory data = abi.encodeCall(IMilestoneEscrow.contribute, (1e6));
            token.transfer(wallets[4], 1e6);
            purse[wallets[4]] += 1e6;
            vm.prank(wallets[4]);
            token.approve(address(p.escrow), type(uint256).max);
            _tryMove(t, wallets[4], address(p.escrow), 0, data, "contribute");
        }
        if (p.state == IMilestoneEscrow.ProjectState.Active) {
            if (p.stage == IMilestoneEscrow.Stage.Working) {
                bytes memory data = abi.encodeCall(IReviewCoordinator.submit, (p.id, m, HASH, URI));
                _tryMove(t, p.creator, address(coordinator), 0, data, "submit");
            } else {
                _probeReview(t, index, m, a);
            }
        }
        if (t.exits > 0 && t.moves > 0) _flag(string.concat("I11 both work: ", t.lastExit, " and ", t.lastMove));
        return t.exits > 0 ? 1 : 0;
    }

    function _probeReview(Trial memory t, uint256 index, uint256 m, uint256 a) private {
        Project storage p = projects[index];
        Attempt storage b = attempts[index][m][a];
        bytes memory data = abi.encodeCall(IReviewCoordinator.settle, (p.id, m, a));
        _tryExit(t, index, address(coordinator), data, "Coordinator.settle");
        data = abi.encodeCall(IReviewCoordinator.requestReviewer, (p.id, m, a));
        _tryMove(t, wallets[5], address(coordinator), DRAW_ETH, data, "requestReviewer");
        if (_foundDraw(b.drawPlusOne)) {
            data = abi.encodeCall(IReviewCoordinator.decide, (p.id, m, a, IReviewCoordinator.Decision(1), HASH, URI));
            _tryMove(t, seats[_reviewerSeat(b)].owner, address(coordinator), 0, data, "decide");
        }
        if (p.stage == IMilestoneEscrow.Stage.Held) {
            // wallets[4] and [5] never review, so one of them may always appeal an approval.
            address who = p.approved ? wallets[4] : p.creator;
            token.transfer(who, 75e6);
            purse[who] += 75e6;
            data = abi.encodeCall(IAppealCourt.challenge, (p.id, m, HASH, URI));
            _tryMove(t, who, address(court), 0, data, "challenge");
        }
        if (b.casePlusOne != 0) _probeCase(t, index, b.casePlusOne - 1);
    }

    function _probeCase(Trial memory t, uint256 index, uint256 id) private {
        CaseBook storage c = cases[id];
        _tryExit(t, index, address(court), abi.encodeCall(IAppealCourt.settle, (id)), "Court.settle");
        bytes memory data = abi.encodeCall(IAppealCourt.requestPanel, (id));
        _tryMove(t, wallets[5], address(court), DRAW_ETH, data, "requestPanel");
        if (!_foundDraw(c.drawPlusOne)) return;
        for (uint256 j = 0; j < 3; ++j) {
            address who = seats[draws[c.drawPlusOne - 1].picks[j]].owner;
            data = abi.encodeCall(IAppealCourt.commit, (id, bytes32(uint256(1))));
            bool commits = _tryMove(t, who, address(court), 0, data, "commit");
            data = abi.encodeCall(IAppealCourt.reveal, (id, c.intent[j], _salt(who)));
            bool reveals = _tryMove(t, who, address(court), 0, data, "reveal");
            _must(!(commits && reveals), "I11 commit and reveal in the same second");
        }
    }

    function _tryMove(Trial memory t, address who, address to, uint256 value, bytes memory data, string memory name)
        private
        returns (bool ok)
    {
        // The wrapper may be broken right now; a request must be judged by its own rules.
        uint256 mark = vmx.snapshotState();
        wrapper.setBroken(false);
        ok = _call(who, to, value, data);
        _must(vmx.revertToState(mark), "handler: snapshot lost");
        if (!ok) return false;
        ++t.moves;
        t.lastMove = name;
    }

    function _tryExit(Trial memory t, uint256 index, address to, bytes memory data, string memory name) private {
        IMilestoneEscrow escrow = projects[index].escrow;
        uint256 m = projects[index].current;
        uint256 a = projects[index].attempt;
        uint256 mark = vmx.snapshotState();
        bool ok = _call(address(0x9A55E7), to, 0, data);
        bytes32 outcome = keccak256(
            abi.encode(
                escrow.state(),
                escrow.stage(),
                escrow.current(),
                escrow.strikes(),
                a == 0 ? IMilestoneEscrow.Result.None : escrow.result(m, a),
                escrow.creatorCredit(),
                escrow.refundPool()
            )
        );
        _must(vmx.revertToState(mark), "handler: snapshot lost");
        if (!ok) return;
        if (t.exits > 0 && t.outcome != outcome) {
            _flag(string.concat("I11 different results: ", t.lastExit, " and ", name));
        }
        ++t.exits;
        t.outcome = outcome;
        t.lastExit = name;
    }
}
