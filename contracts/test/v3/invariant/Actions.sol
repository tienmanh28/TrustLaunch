// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "../../../src/v3/interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {Ledger} from "./Ledger.sol";

/// @notice One function for every call a user can make. Each one asks the books whether the spec allows the call,
/// makes the call, compares, and only then updates the books. A call the spec forbids that succeeds, or a call the
/// spec allows that reverts, is a violation.
abstract contract Actions is Ledger {
    uint256 internal constant WALLETS = 20;
    /// @dev What a caller sends for a draw. The mock wrapper costs 0.0005 ether; the rest must come back.
    uint256 internal constant DRAW_ETH = 0.01 ether;
    uint256 internal constant DRAW_PRICE = 0.0005 ether;
    string internal constant URI = "ipfs://x";
    bytes32 internal constant HASH = keccak256("x");

    address[WALLETS] internal wallets;
    /// @dev Set by an action that is allowed to raise creatorCredit (I4).
    bool internal finalizing;
    bytes internal returned;

    // ---------------------------------------------------------------- calling and judging

    function _call(address who, address to, uint256 value, bytes memory data) internal returns (bool ok) {
        vm.prank(who);
        (ok, returned) = to.call{value: value}(data);
    }

    /// @return apply_ Whether the books must change.
    function _judge(string memory name, bool allowed, bool ok) internal returns (bool apply_) {
        if (ok && !allowed) _flag(string.concat("forbidden call succeeded: ", name));
        if (!ok && allowed) _flag(string.concat("allowed call reverted: ", name));
        if (!allowed && !ok) _count(Reach.ForbiddenCallRefused);
        return allowed && ok;
    }

    function _give2(address who, uint256 amount) internal {
        token.transfer(who, amount);
        purse[who] += amount;
    }

    /// @dev Whether a draw can be bought with this ETH. Zero never buys one.
    function _buys(uint256 value) internal returns (bool) {
        if (value > 0 && wrapperBroken) _count(Reach.BrokenWrapperRefused);
        return value >= DRAW_PRICE && !wrapperBroken;
    }

    // ---------------------------------------------------------------- pool

    function _doStake(address who) internal {
        _give2(who, 240e6);
        bool allowed = activeSeatPlusOne[who] == 0;
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.stake, ()));
        if (_judge("stake", allowed, ok)) _bookStake(who);
    }

    function _doTopUp(address who, uint256 id) internal {
        bool allowed = _canTopUp(who, id);
        uint256 missing = id < seats.length ? 240e6 - seats[id].balance - seats[id].reserve : 0;
        _give2(who, missing);
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.topUp, (id)));
        if (!_judge("topUp", allowed, ok)) return;
        SeatBook storage s = seats[id];
        purse[who] -= missing;
        s.balance = 200e6;
        s.reserve = 40e6;
        s.cutAt = 0;
        s.maturesAt = clock + 7 days;
        if (!s.listed) {
            s.listed = true;
            live.push(id);
        }
        _count(Reach.ToppedUp);
    }

    function _doExit(address who, uint256 id) internal {
        bool allowed = id < seats.length && seats[id].owner == who && seats[id].exitAt == 0;
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.requestExit, (id)));
        if (!_judge("requestExit", allowed, ok)) return;
        seats[id].exitAt = clock;
        activeSeatPlusOne[who] = 0;
        --seatedWallets;
    }

    function _doWithdrawSeat(address who, uint256 id) internal {
        bool allowed = _canWithdrawSeat(who, id);
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.withdrawSeat, (id)));
        if (!allowed && !ok && id < seats.length && _couldWithdrawIfMature(who, seats[id])) {
            _must(bytes4(returned) == IReviewerPool.TooEarly.selector, "early withdrawal refused for another reason");
            _count(Reach.EarlyWithdrawalRefused);
        }
        if (!_judge("withdrawSeat", allowed, ok)) return;
        SeatBook storage s = seats[id];
        purse[who] += s.balance + uint256(s.reserve);
        s.balance = 0;
        s.reserve = 0;
        if (_queueEmpty() && s.listed) _unlist(id);
        _count(Reach.SeatWithdrawn);
        _dropSeatIfDone(id);
    }

    function _doPrune(address who, uint256 id) internal {
        bool allowed = _canPrune(id);
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.prune, (id)));
        if (!_judge("prune", allowed, ok)) return;
        _unlist(id);
        _count(Reach.SeatPruned);
        _dropSeatIfDone(id);
    }

    /// @dev A withdrawn seat that left the list never changes again, so the checks stop looking at it.
    function _dropSeatIfDone(uint256 id) internal {
        SeatBook storage s = seats[id];
        if (s.listed || s.exitAt == 0 || s.balance + uint256(s.reserve) > 0) return;
        s.closed = true;
        for (uint256 i = 0; i < openSeats.length; ++i) {
            if (openSeats[i] == id) {
                openSeats[i] = openSeats[openSeats.length - 1];
                openSeats.pop();
                return;
            }
        }
    }

    /// @dev Spec 5.1: the last seat of the list moves into the gap. The order matters, because it decides who a random
    /// word points at. _checkSeats compares every position with this list.
    function _unlist(uint256 id) internal {
        seats[id].listed = false;
        uint256 last = live[live.length - 1];
        for (uint256 i = 0; i < live.length; ++i) {
            if (live[i] == id) live[i] = last;
        }
        live.pop();
        _must(pool.seat(id).position == type(uint32).max, "removed seat still has a position");
    }

    function _doClaim(address who) internal {
        bool allowed = creditOf[who] > 0;
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.claim, ()));
        if (!_judge("claim", allowed, ok)) return;
        purse[who] += creditOf[who];
        creditOf[who] = 0;
    }

    function _doProcess(address who, uint256 maxTries) internal {
        bool allowed = _canProcess(maxTries);
        uint256 from = head;
        bool ok = _call(who, address(pool), 0, abi.encodeCall(IReviewerPool.processDraws, (maxTries)));
        if (!_judge("processDraws", allowed, ok)) return;
        _bookProcess(maxTries);
        for (uint256 d = from; d < head; ++d) {
            _checkOutcome(d);
        }
    }

    /// @dev I7, I8 and I15 on what the contract really did, using only the facts fixed at the request.
    function _checkOutcome(uint256 id) internal {
        Draw storage d = draws[id];
        (IReviewerPool.Status status,, uint32[] memory got) = pool.drawResult(id);
        if (status != IReviewerPool.Status.Found) return;
        _must(got.length == d.count, "I7 wrong number of people drawn");
        for (uint256 i = 0; i < got.length; ++i) {
            address owner = seats[got[i]].owner;
            _must(!_isPartyBefore(d, owner), "I7 a party was drawn");
            for (uint256 j = 0; j < i; ++j) {
                _must(seats[got[j]].owner != owner, "I7 one wallet drawn twice");
            }
        }
        if (d.module != BY_COORDINATOR) return;
        uint256 i_;
        while (d.eligible >> _pickAt(d, i_) & 1 == 0) ++i_;
        _must(got[0] == live[_pickAt(d, i_)], "I15 a busy seat moved the draw to someone else");
    }

    /// @dev For a reviewer draw the new reviewer now counts as a reviewer of this attempt, so look one attempt back.
    function _isPartyBefore(Draw storage d, address who) internal view returns (bool) {
        if (d.module == BY_COORDINATOR) return _isParty(d.project, d.milestone, d.attempt - 1, who);
        Attempt storage a = attempts[d.project][d.milestone][d.attempt];
        if (a.casePlusOne == 0 || cases[a.casePlusOne - 1].challenger == who) return true;
        if (cases[a.casePlusOne - 1].panelCaller == who) return true;
        return _isParty(d.project, d.milestone, d.attempt, who);
    }

    /// @dev The word provider answers request `id + 1`. The callback must never fail when the wrapper calls it.
    function _doAnswer(uint256 id, uint256 word) internal {
        if (id >= draws.length) return;
        Draw storage d = draws[id];
        _must(wrapper.fulfill(id + 1, word), "VRF callback reverted");
        if (clock > d.requestedAt + 1 days) return _count(Reach.LateWord);
        if (d.hasWord) return _count(Reach.SecondWord);
        d.hasWord = true;
        d.word = word;
    }

    // ---------------------------------------------------------------- escrow

    function _doContribute(uint256 index, address who, uint256 amount) internal {
        Project storage p = projects[index];
        _give2(who, amount);
        vm.prank(who);
        token.approve(address(p.escrow), type(uint256).max);
        bool allowed = p.state == IMilestoneEscrow.ProjectState.Funding && clock <= p.fundingDeadline
            && who != p.creator && amount > 0;
        bool ok = _call(who, address(p.escrow), 0, abi.encodeCall(IMilestoneEscrow.contribute, (amount)));
        if (!_judge("contribute", allowed, ok)) return;
        uint256 taken = amount < p.goal - p.raised ? amount : p.goal - p.raised;
        if (contributed[index][who] == 0) funders[index].push(who);
        contributed[index][who] += taken;
        shareOf[index][who] += taken;
        p.shares += taken;
        p.raised += taken;
        purse[who] -= taken;
        if (p.raised == p.goal) {
            p.state = IMilestoneEscrow.ProjectState.Active;
            p.stage = IMilestoneEscrow.Stage.Working;
            p.workDeadline = clock + works[index][0];
        }
    }

    function _doFinalize(uint256 index, address who) internal {
        Project storage p = projects[index];
        bool allowed = _canFinalize(p);
        finalizing = allowed;
        bool ok = _call(who, address(p.escrow), 0, abi.encodeCall(IMilestoneEscrow.finalize, ()));
        if (_judge("finalize", allowed, ok)) _bookFinalize(index);
    }

    function _doExpire(uint256 index, address who) internal {
        Project storage p = projects[index];
        bool allowed = _canExpire(p);
        bool ok = _call(who, address(p.escrow), 0, abi.encodeCall(IMilestoneEscrow.expire, ()));
        if (_judge("expire", allowed, ok)) _bookExpire(index);
    }

    function _doWithdraw(uint256 index, address who) internal {
        Project storage p = projects[index];
        bool allowed = who == p.creator && p.credit > 0;
        bool ok = _call(who, address(p.escrow), 0, abi.encodeCall(IMilestoneEscrow.withdraw, ()));
        if (!_judge("withdraw", allowed, ok)) return;
        purse[who] += p.credit;
        p.withdrawn += p.credit;
        p.credit = 0;
    }

    function _doRefund(uint256 index, address who) internal {
        Project storage p = projects[index];
        bool allowed = p.state == IMilestoneEscrow.ProjectState.Refundable && shareOf[index][who] > 0;
        bool ok = _call(who, address(p.escrow), 0, abi.encodeCall(IMilestoneEscrow.refund, ()));
        if (!_judge("refund", allowed, ok)) return;
        uint256 amount = p.refundPool * shareOf[index][who] / p.shares;
        p.shares -= shareOf[index][who];
        shareOf[index][who] = 0;
        p.refundPool -= amount;
        p.refunded += amount;
        purse[who] += amount;
    }

    // ---------------------------------------------------------------- coordinator

    function _doSubmit(uint256 index, address who, uint256 milestone, uint256 value, bool badEvidence) internal {
        Project storage p = projects[index];
        bool over = p.stage == IMilestoneEscrow.Stage.Held && !p.approved;
        bool allowed = p.state == IMilestoneEscrow.ProjectState.Active && who == p.creator && milestone == p.current
            && !badEvidence && (value == 0 || _buys(value));
        if (over) {
            // Accepting the rejection must leave a try: 3 strikes or 4 attempts end the project, which is finalize's job.
            allowed = allowed && p.strikes < 2 && p.attempt < 4;
        } else {
            allowed = allowed && p.stage == IMilestoneEscrow.Stage.Working && clock <= p.workDeadline;
        }
        bytes memory data =
            abi.encodeCall(IReviewCoordinator.submit, (p.id, milestone, badEvidence ? bytes32(0) : HASH, URI));
        bool ok = _call(who, address(coordinator), value, data);
        if (!_judge("submit", allowed, ok)) return;
        if (over) {
            _endAttempt(index, IMilestoneEscrow.Result.Rejected);
            _count(Reach.RejectionAcceptedByResubmit);
        }
        ++p.attempt;
        p.challengedAt = 0;
        p.stageSince = clock;
        p.stage = IMilestoneEscrow.Stage.InReview;
        ++p.open;
        attempts[index][milestone][p.attempt].submittedAt = clock;
        openAttempts.push(AttemptRef(uint32(index), uint8(milestone), p.attempt));
        if (value > 0) _bookDraw(BY_COORDINATOR, index, milestone, p.attempt, address(0), address(0));
    }

    function _canRequestReviewer(uint256 index, uint256 milestone, uint256 attempt) internal view returns (bool) {
        Project storage p = projects[index];
        Attempt storage a = attempts[index][milestone][attempt];
        return a.submittedAt != 0 && !a.settled && p.state == IMilestoneEscrow.ProjectState.Active
            && p.stage == IMilestoneEscrow.Stage.InReview && p.current == milestone && p.attempt == attempt
            && _noDrawRunning(a.drawPlusOne) && clock <= a.submittedAt + 14 days
            && (a.requestedAt == 0 || clock > a.requestedAt + 6 days);
    }

    function _doRequestReviewer(uint256 index, uint256 milestone, uint256 attempt, address who, uint256 value)
        internal
    {
        bool allowed = _canRequestReviewer(index, milestone, attempt) && _buys(value);
        bytes memory data = abi.encodeCall(IReviewCoordinator.requestReviewer, (projects[index].id, milestone, attempt));
        bool ok = _call(who, address(coordinator), value, data);
        if (_judge("requestReviewer", allowed, ok)) {
            _bookDraw(BY_COORDINATOR, index, milestone, attempt, address(0), address(0));
        }
    }

    function _canDecide(uint256 index, uint256 milestone, uint256 attempt, address who) internal view returns (bool) {
        Attempt storage a = attempts[index][milestone][attempt];
        return a.submittedAt != 0 && !a.settled && a.decision == 0 && _foundDraw(a.drawPlusOne)
            && seats[_reviewerSeat(a)].owner == who && clock <= draws[a.drawPlusOne - 1].resolvedAt + 2 days;
    }

    function _doDecide(uint256 index, uint256 milestone, uint256 attempt, address who, uint8 decision, bool badReport)
        internal
    {
        Project storage p = projects[index];
        bool allowed = decision != 0 && !badReport && _canDecide(index, milestone, attempt, who);
        bytes memory data = abi.encodeCall(
            IReviewCoordinator.decide,
            (p.id, milestone, attempt, IReviewCoordinator.Decision(decision), badReport ? bytes32(0) : HASH, URI)
        );
        uint256 before = decision == UNAVAILABLE && allowed ? _depositsAndStrikes(index) : 0;
        bool ok = _call(who, address(coordinator), 0, data);
        if (!_judge("decide", allowed, ok)) return;
        Attempt storage a = attempts[index][milestone][attempt];
        a.decision = decision;
        a.decidedAt = clock;
        if (decision != UNAVAILABLE) {
            p.approved = decision == APPROVED;
            p.stage = IMilestoneEscrow.Stage.Held;
            p.stageSince = clock;
            return;
        }
        _must(_depositsAndStrikes(index) == before, "I14 Unavailable changed a deposit or the strikes");
        _must(coordinator.budget(p.id) + 20e6 == p.budget, "I14 Unavailable did not take exactly 20");
        _count(Reach.ReviewerUnavailable);
        p.budget -= 20e6;
        burned += 20e6;
        _freeReviewer(a);
        if (results[index][milestone][attempt] == IMilestoneEscrow.Result.None) {
            _endAttempt(index, IMilestoneEscrow.Result.Undecided);
        }
        _closeAttempt(index, milestone, attempt);
    }

    /// @dev Fingerprint of the contracts, not of the books: I14 is about a change, so it needs the value before.
    function _depositsAndStrikes(uint256 index) internal view returns (uint256 print) {
        print = uint256(keccak256(abi.encode(projects[index].escrow.strikes())));
        for (uint256 i = 0; i < openSeats.length; ++i) {
            IReviewerPool.Seat memory s = pool.seat(openSeats[i]);
            print = uint256(keccak256(abi.encode(print, s.balance, s.reserve)));
        }
    }

    function _doSettle(uint256 index, uint256 milestone, uint256 attempt, address who) internal {
        bool allowed = _canSettle(index, milestone, attempt);
        finalizing = allowed;
        bytes memory data = abi.encodeCall(IReviewCoordinator.settle, (projects[index].id, milestone, attempt));
        bool ok = _call(who, address(coordinator), 0, data);
        if (_judge("Coordinator.settle", allowed, ok)) _bookSettle(index, milestone, attempt);
    }

    function _doCloseBudget(uint256 index, address who) internal {
        Project storage p = projects[index];
        bool allowed = _isOver(p) && p.open == 0 && p.budget > 0;
        bool ok = _call(who, address(coordinator), 0, abi.encodeCall(IReviewCoordinator.closeBudget, (p.id)));
        if (!_judge("closeBudget", allowed, ok)) return;
        _credit(p.creator, p.budget);
        p.budget = 0;
    }

    // ---------------------------------------------------------------- court

    function _canChallenge(uint256 index, uint256 milestone, address who) internal view returns (bool) {
        Project storage p = projects[index];
        if (p.state != IMilestoneEscrow.ProjectState.Active || p.stage != IMilestoneEscrow.Stage.Held) return false;
        if (milestone != p.current || p.challengedAt != 0 || clock > p.stageSince + 3 days) return false;
        if (!p.approved) return who == p.creator;
        return who != p.creator && who != seats[_reviewerSeat(attempts[index][p.current][p.attempt])].owner;
    }

    function _doChallenge(uint256 index, uint256 milestone, address who, uint256 value, bool badEvidence) internal {
        Project storage p = projects[index];
        _give2(who, 75e6);
        bool allowed = !badEvidence && _canChallenge(index, milestone, who) && (value == 0 || _buys(value));
        bytes memory data =
            abi.encodeCall(IAppealCourt.challenge, (p.id, milestone, badEvidence ? bytes32(0) : HASH, URI));
        bool ok = _call(who, address(court), value, data);
        if (!_judge("challenge", allowed, ok)) return;
        purse[who] -= 75e6;
        openCases.push(cases.length);
        CaseBook storage c = cases.push();
        c.project = index;
        c.milestone = p.current;
        c.attempt = p.attempt;
        c.challenger = who;
        c.challengedAt = clock;
        c.publicUntil = p.stageSince + 3 days;
        Attempt storage a = _attemptOf(p, index);
        a.challenged = true;
        a.casePlusOne = uint32(cases.length);
        p.stage = IMilestoneEscrow.Stage.Challenged;
        p.challengedAt = clock;
        if (value > 0) _bookPanelDraw(c, who);
    }

    /// @dev Whoever pays for a draw replaces the caller of the one before (spec 2.4).
    function _bookPanelDraw(CaseBook storage c, address who) internal {
        c.panelCaller = who;
        _bookDraw(BY_COURT, c.project, c.milestone, c.attempt, c.challenger, who);
        c.drawPlusOne = uint32(draws.length);
    }

    function _canRequestPanel(uint256 id) internal view returns (bool) {
        if (id >= cases.length || cases[id].settled) return false;
        return _noDrawRunning(cases[id].drawPlusOne) && clock <= cases[id].challengedAt + 3 days;
    }

    function _doRequestPanel(uint256 id, address who, uint256 value) internal {
        bool allowed = _canRequestPanel(id) && _buys(value);
        bool ok = _call(who, address(court), value, abi.encodeCall(IAppealCourt.requestPanel, (id)));
        if (_judge("requestPanel", allowed, ok)) _bookPanelDraw(cases[id], who);
    }

    function _doAddEvidence(uint256 id, address who, bool bad) internal {
        bool allowed = !bad && id < cases.length && !cases[id].settled;
        bytes memory data = abi.encodeCall(IAppealCourt.addEvidence, (id, HASH, bad ? "" : URI));
        _judge("addEvidence", allowed, _call(who, address(court), 0, data));
    }

    /// @dev Formula of spec 2.4, not a call to Court.voteHash.
    function _sealed(uint256 id, address juror, uint8 vote) internal view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(court), id, juror, vote, _salt(juror)));
    }

    function _canCommit(uint256 id, address who) internal view returns (bool) {
        if (id >= cases.length || cases[id].settled) return false;
        uint256 j = _jurorIndex(cases[id], who);
        return j < 3 && !cases[id].sealedIn[j] && clock <= _sealingEnds(cases[id]);
    }

    function _doCommit(uint256 id, address who, uint8 vote, bool empty) internal {
        bool allowed = !empty && _canCommit(id, who);
        bytes32 value = empty ? bytes32(0) : _sealed(id, who, vote);
        bool ok = _call(who, address(court), 0, abi.encodeCall(IAppealCourt.commit, (id, value)));
        if (!_judge("commit", allowed, ok)) return;
        uint256 j = _jurorIndex(cases[id], who);
        cases[id].sealedIn[j] = true;
        cases[id].intent[j] = vote;
    }

    function _canReveal(uint256 id, address who, uint8 vote) internal view returns (bool) {
        if (id >= cases.length || cases[id].settled) return false;
        CaseBook storage c = cases[id];
        uint256 j = _jurorIndex(c, who);
        if (j == 3 || !c.sealedIn[j] || c.votes[j] != 0 || vote == 0 || vote > 2 || c.intent[j] != vote) return false;
        return clock > _sealingEnds(c) && clock <= _sealingEnds(c) + 1 days;
    }

    function _doReveal(uint256 id, address who, uint8 vote) internal {
        bool allowed = _canReveal(id, who, vote);
        bool ok = _call(who, address(court), 0, abi.encodeCall(IAppealCourt.reveal, (id, vote, _salt(who))));
        if (!_judge("reveal", allowed, ok)) return;
        cases[id].votes[_jurorIndex(cases[id], who)] = vote;
        ++cases[id].reveals;
    }

    function _doCourtSettle(uint256 id, address who) internal {
        bool allowed = _canCourtSettle(id);
        bool ok = _call(who, address(court), 0, abi.encodeCall(IAppealCourt.settle, (id)));
        if (_judge("Court.settle", allowed, ok)) _bookCourtSettle(id);
    }

    // ---------------------------------------------------------------- registry

    enum Flaw {
        None,
        SmallMilestone,
        LargeGoal,
        UsedSlug,
        LateFunding,
        ShortWork
    }

    /// @dev Milestones by shape: 1 x 300, 2 x 150, 5 x 100. Work from 1 to 20 days.
    function _doCreate(address who, uint8 milestones, uint8 mood, Flaw flaw, uint256 seed) internal {
        IMilestoneEscrow.Terms[] memory terms = new IMilestoneEscrow.Terms[](milestones);
        uint256 goal;
        for (uint256 i = 0; i < milestones; ++i) {
            uint128 amount = milestones == 1 ? 300e6 : milestones == 2 ? 150e6 : 100e6;
            terms[i] = IMilestoneEscrow.Terms(amount, uint64(1 days + (seed >> (i * 8)) % 20 days));
            goal += amount;
        }
        if (flaw == Flaw.SmallMilestone) terms[0].amount = 100e6 - 1;
        if (flaw == Flaw.LargeGoal) terms[0].amount = uint128(500e6 - goal + terms[0].amount + 1);
        if (flaw == Flaw.ShortWork) terms[0].workDuration = 1 days - 1;
        uint64 deadline = clock + 1 days + uint64(seed % 20 days);
        if (flaw == Flaw.LateFunding) deadline = clock + 90 days + 1;
        string memory slug = string.concat("project-", vmx.toString(flaw == Flaw.UsedSlug ? slugCount : slugCount + 1));
        bool allowed = flaw == Flaw.None && seatedWallets >= 8;
        _give2(who, 80e6 * uint256(milestones));
        bytes memory data = abi.encodeCall(IProjectRegistry.createProject, (slug, URI, HASH, deadline, terms));
        bool ok = _call(who, address(registry), 0, data);
        if (!_judge("createProject", allowed, ok)) return;
        ++slugCount;
        _bookCreate(who, mood, deadline, goal, terms, slug);
    }

    function _bookCreate(
        address who,
        uint8 mood,
        uint64 deadline,
        uint256 goal,
        IMilestoneEscrow.Terms[] memory terms,
        string memory slug
    ) private {
        uint256 index = projects.length;
        Project storage p = projects.push();
        address at;
        (p.id, at) = abi.decode(returned, (bytes32, address));
        _must(p.id == keccak256(abi.encode(who, keccak256(bytes(slug)))), "wrong project id");
        p.escrow = MilestoneEscrow(at);
        p.creator = who;
        p.milestones = uint8(terms.length);
        p.mood = mood;
        p.fundingDeadline = deadline;
        p.goal = goal;
        p.budget = 80e6 * terms.length;
        purse[who] -= 80e6 * terms.length;
        for (uint256 i = 0; i < terms.length; ++i) {
            amounts[index].push(terms[i].amount);
            works[index].push(terms[i].workDuration);
        }
        liveProjects.push(index);
    }

    // ---------------------------------------------------------------- strays and intruders

    function _doDonate(uint256 seed) internal {
        uint256 amount = 1 + seed % 5e6;
        if (seed % 2 == 0) {
            token.transfer(address(pool), amount);
            poolDonated += amount;
        } else {
            uint256 index = liveProjects[(seed >> 8) % liveProjects.length];
            token.transfer(address(projects[index].escrow), amount);
            projects[index].donated += amount;
        }
    }

    /// @dev Functions that only a module, the wrapper or the registry may call. Nobody here is one of them.
    function _doIntrude(uint256 seed) internal {
        address who = wallets[(seed >> 8) % WALLETS];
        Project storage p = projects[liveProjects[(seed >> 16) % liveProjects.length]];
        uint256 id = seats.length == 0 ? 0 : (seed >> 24) % seats.length;
        uint256 kind = seed % 17;
        address to = address(pool);
        bytes memory data;
        if (kind == 0) data = abi.encodeCall(IReviewerPool.pay, (who, 1e6));
        if (kind == 1) data = abi.encodeCall(IReviewerPool.burn, (1e6));
        if (kind == 2) data = abi.encodeCall(IReviewerPool.collect, (p.creator, 0));
        if (kind == 3) data = abi.encodeCall(IReviewerPool.slashReview, (id, 1, address(court)));
        if (kind == 4) data = abi.encodeCall(IReviewerPool.slashJuror, (id, 1));
        if (kind == 5) data = abi.encodeCall(IReviewerPool.release, (id));
        if (kind == 6) data = abi.encodeCall(IReviewerPool.requestDraw, (0, 1, who));
        if (kind == 7) {
            data = abi.encodeWithSignature("rawFulfillRandomWords(uint256,uint256[])", draws.length, new uint256[](1));
        }
        if (kind == 8) data = abi.encodeCall(IReviewCoordinator.openBudget, (p.id, who, 1));
        if (kind == 9) data = abi.encodeCall(IReviewCoordinator.onChallenge, (p.id, p.current, who));
        if (kind == 10) {
            data = abi.encodeCall(
                IReviewCoordinator.onVerdict, (p.id, p.current, p.attempt, IReviewCoordinator.Verdict.Upheld)
            );
        }
        if (kind == 11) data = abi.encodeCall(IMilestoneEscrow.onSubmit, ());
        if (kind == 12) data = abi.encodeCall(IMilestoneEscrow.onDecision, (true));
        if (kind == 13) data = abi.encodeCall(IMilestoneEscrow.onChallenge, ());
        if (kind == 14) data = abi.encodeCall(IMilestoneEscrow.onVerdict, (true));
        if (kind == 15) data = abi.encodeCall(IMilestoneEscrow.onUndecided, ());
        if (kind == 16) data = abi.encodeCall(IMilestoneEscrow.withdraw, ());
        if (kind >= 8) to = kind <= 10 ? address(coordinator) : address(p.escrow);
        if (kind == 16 && who == p.creator) return _doWithdraw(liveProjects[(seed >> 16) % liveProjects.length], who);
        _judge(
            string.concat("intruder call ", vmx.toString(kind)), false, _call(who, to, kind == 6 ? DRAW_ETH : 0, data)
        );
    }
}
