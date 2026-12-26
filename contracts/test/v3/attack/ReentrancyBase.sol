// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {ReviewBase} from "../unit-review/ReviewBase.sol";
import {MockWrapper} from "../base/MockWrapper.sol";
import {HookToken, Puppet} from "./Puppets.sol";

/// @notice A world in which nearly every state-changing function has a call that works right now, so that a nested call
/// has something to win.
/// @dev The rule for every pair (outer, inner): a nested call may only do what the same two calls could do one after the
/// other. So the state after nesting must equal "outer then inner" or "inner then outer"; when the nested call is
/// refused it must equal "outer alone"; and when the outer call reverts nothing may have changed.
abstract contract ReentrancyBase is ReviewBase {
    /// @dev OpenZeppelin's guard. The spec asks for `nonReentrant` (section 5) from this library (section 8.1).
    bytes4 internal constant GUARD = bytes4(keccak256("ReentrancyGuardReentrantCall()"));
    uint256 private constant ETH = 0.01 ether;

    struct Call {
        string name;
        Puppet actor;
        address target;
        uint256 value;
        bytes data;
        /// @dev Works when sent alone from the prepared world.
        bool valid;
        /// @dev Carries `nonReentrant`: moves tokens, sends ETH or calls the Pool, and also commit and reveal.
        bool guarded;
    }

    Call[] internal inner;
    Puppet internal payer;
    Puppet internal fresh;
    address private plainCreator = address(0xC0002);
    address private plainFunder = address(0xF0002);
    bytes32[] private ids;
    bytes32 private queued;
    mapping(string name => bytes32) internal project;
    mapping(string name => uint256) internal caseOf;

    function _at(string memory name) internal view returns (MilestoneEscrow) {
        return MilestoneEscrow(registry.escrowOf(project[name]));
    }

    function _new(string memory name, bool byPayer) private returns (bytes32 id, MilestoneEscrow escrow) {
        creator = byPayer ? address(payer) : plainCreator;
        funder = byPayer ? plainFunder : address(payer);
        (id, escrow) = _funded(_amounts(100 * UNIT));
        project[name] = id;
        ids.push(id);
    }

    function _short(string memory name) private returns (MilestoneEscrow escrow) {
        creator = plainCreator;
        _give(creator, 80 * UNIT);
        uint64 deadline = uint64(_now() + 1 days);
        vm.prank(creator);
        (bytes32 id, address at) =
            registry.createProject(name, "ipfs://meta", keccak256("meta"), deadline, _terms(_amounts(100 * UNIT)));
        project[name] = id;
        ids.push(id);
        escrow = MilestoneEscrow(at);
    }

    function _build(bool hostileToken, bool busyQueue) internal {
        vm.warp(1_800_000_000);
        token = hostileToken ? MockUSDC(address(new HookToken(1e15))) : new MockUSDC(1e15);
        wrapper = new MockWrapper();
        _deployCore(address(wrapper));
        payer = new Puppet();
        fresh = new Puppet();
        for (uint256 i = 0; i < 16; ++i) {
            reviewers.push(address(new Puppet()));
            _seat(reviewers[i]);
        }
        _skip(7 days);
        _oldProjects();
        _skip(3 days + 1);
        _newProjects();
        if (busyQueue) {
            (bytes32 id, MilestoneEscrow escrow) = _new("queued", false);
            _word(_submit(id, escrow), _wordFor(15, 16));
        }
        _give(reviewers[4], 40 * UNIT);
        _give(address(fresh), 1_000 * UNIT);
        _give(address(payer), 1_000 * UNIT);
        _skip(1);
        _list(busyQueue);
    }

    /// @dev Started a little more than three days before the calls under test.
    function _oldProjects() private {
        MilestoneEscrow escrow;
        bytes32 id;
        (id, escrow) = _new("done", true);
        _held(id, escrow, 0, true);
        (id, escrow) = _new("noPanel", false);
        _held(id, escrow, 1, true);
        caseOf["noPanel"] = _challengeFree(id, escrow, address(payer));
        (id, escrow) = _new("open", false);
        _held(id, escrow, 2, true);
        uint256 caseId = _panel(id, escrow, address(payer), [uint256(5), 6, 7]);
        caseOf["open"] = caseId;
        for (uint256 i = 5; i <= 7; ++i) {
            _commit(caseId, reviewers[i], 1);
        }
        (id, escrow) = _new("ripe", false);
        _held(id, escrow, 3, true);
        (id, escrow) = _new("cut", false);
        _drawn(id, escrow, 4);
        (id, escrow) = _new("silent", false);
        _drawn(id, escrow, 14);
        (id, escrow) = _new("paid", false);
        _held(id, escrow, 13, true);
        caseOf["paid"] = _challengeFree(id, escrow, address(payer));
        _short("late");
        escrow = _short("refund");
        _fund(escrow, address(payer), 60 * UNIT);
        vm.prank(reviewers[8]);
        pool.requestExit(8);
    }

    function _newProjects() private {
        coordinator.settle(project["done"], 0, 1);
        coordinator.settle(project["cut"], 0, 1);
        court.settle(caseOf["paid"]);
        _at("refund").expire();
        // A seat released in the second of a draw still counts as busy for that draw.
        _skip(1);
        (bytes32 id, MilestoneEscrow escrow) = _new("held", false);
        _held(id, escrow, 9, true);
        (id, escrow) = _new("heldRejected", true);
        _held(id, escrow, 0, false);
        (id, escrow) = _new("asked", false);
        _held(id, escrow, 10, true);
        caseOf["asked"] = _challengeFree(id, escrow, address(payer));
        (id, escrow) = _new("sealing", false);
        _held(id, escrow, 11, true);
        caseOf["sealing"] = _panel(id, escrow, address(payer), [uint256(5), 6, 7]);
        (id, escrow) = _new("undecided", false);
        _drawn(id, escrow, 12);
        (id, escrow) = _new("inReview", true);
        _submitFree(id, escrow);
        _new("working", true);
        _new("working2", true);
        creator = plainCreator;
        (id, escrow) = _project(_amounts(100 * UNIT));
        project["funding"] = id;
        ids.push(id);
        vm.prank(address(payer));
        token.approve(address(escrow), type(uint256).max);
        vm.prank(address(fresh));
        token.approve(address(escrow), type(uint256).max);
    }

    // ---------------------------------------------------------------- every state-changing function

    function _add(string memory name, address actor, address target, uint256 value, bytes memory data, uint256 flags)
        private
    {
        inner.push(Call(name, Puppet(payable(actor)), target, value, data, flags & 1 != 0, flags & 2 != 0));
    }

    function _list(bool busyQueue) private {
        _listPool(busyQueue);
        _listEscrow();
        _listCoordinator();
        _listCourt();
        _add("createProject", address(payer), address(registry), 0, _create("nested"), 3);
        _add("createProject same slug", address(payer), address(registry), 0, _create("outer"), 3);
        _add("issue", address(payer), address(credential), 0, abi.encodeCall(credential.issue, (project["done"])), 1);
    }

    function _create(string memory slug) internal view returns (bytes memory) {
        return abi.encodeCall(
            registry.createProject,
            (slug, "ipfs://meta", keccak256("meta"), uint64(_now() + 30 days), _terms(_amounts(100 * UNIT)))
        );
    }

    function _listPool(bool busyQueue) private {
        address p = address(payer);
        address at = address(pool);
        uint256[] memory words = new uint256[](1);
        _add("stake", address(fresh), at, 0, abi.encodeCall(pool.stake, ()), 3);
        _add("topUp", reviewers[4], at, 0, abi.encodeCall(pool.topUp, (4)), 3);
        _add("requestExit", reviewers[15], at, 0, abi.encodeCall(pool.requestExit, (15)), 1);
        _add("withdrawSeat", reviewers[8], at, 0, abi.encodeCall(pool.withdrawSeat, (8)), 3);
        _add("prune", p, at, 0, abi.encodeCall(pool.prune, (8)), busyQueue ? 0 : 1);
        _add("prune cut", p, at, 0, abi.encodeCall(pool.prune, (4)), busyQueue ? 0 : 1);
        _add("claim", reviewers[0], at, 0, abi.encodeCall(pool.claim, ()), 3);
        _add("claim payer", p, at, 0, abi.encodeCall(pool.claim, ()), 3);
        _add("processDraws", p, at, 0, abi.encodeCall(pool.processDraws, (256)), busyQueue ? 1 : 0);
        _add("requestDraw", p, at, ETH, abi.encodeCall(pool.requestDraw, (0, 1, p)), 0);
        _add("collect", p, at, 0, abi.encodeCall(pool.collect, (address(fresh), UNIT)), 0);
        _add("pay", p, at, 0, abi.encodeCall(pool.pay, (p, UNIT)), 0);
        _add("burn", p, at, 0, abi.encodeCall(pool.burn, (UNIT)), 0);
        _add("slashReview", p, at, 0, abi.encodeCall(pool.slashReview, (9, 1, p)), 0);
        _add("slashJuror", p, at, 0, abi.encodeCall(pool.slashJuror, (5, 1)), 0);
        _add("release", p, at, 0, abi.encodeCall(pool.release, (9)), 0);
        bytes memory data = abi.encodeWithSignature("rawFulfillRandomWords(uint256,uint256[])", 1, words);
        _add("rawFulfill", p, at, 0, data, 0);
    }

    function _listEscrow() private {
        address p = address(payer);
        address at = address(_at("funding"));
        _add("contribute part", p, at, 0, abi.encodeCall(IMilestoneEscrow.contribute, (30 * UNIT)), 3);
        _add("contribute all", address(fresh), at, 0, abi.encodeCall(IMilestoneEscrow.contribute, (100 * UNIT)), 3);
        _add("finalize", p, address(_at("ripe")), 0, abi.encodeCall(IMilestoneEscrow.finalize, ()), 1);
        _add("finalize held", p, address(_at("held")), 0, abi.encodeCall(IMilestoneEscrow.finalize, ()), 0);
        _add("expire", p, address(_at("late")), 0, abi.encodeCall(IMilestoneEscrow.expire, ()), 1);
        _add("expire working", p, address(_at("working")), 0, abi.encodeCall(IMilestoneEscrow.expire, ()), 0);
        _add("withdraw", p, address(_at("done")), 0, abi.encodeCall(IMilestoneEscrow.withdraw, ()), 3);
        _add("refund", p, address(_at("refund")), 0, abi.encodeCall(IMilestoneEscrow.refund, ()), 3);
        at = address(_at("held"));
        _add("onSubmit", p, address(_at("working")), 0, abi.encodeCall(IMilestoneEscrow.onSubmit, ()), 0);
        _add("onDecision", p, address(_at("inReview")), 0, abi.encodeCall(IMilestoneEscrow.onDecision, (true)), 0);
        _add("onChallenge", p, at, 0, abi.encodeCall(IMilestoneEscrow.onChallenge, ()), 0);
        at = address(_at("asked"));
        _add("onVerdict", p, at, 0, abi.encodeCall(IMilestoneEscrow.onVerdict, (false)), 0);
        _add("onUndecided", p, at, 0, abi.encodeCall(IMilestoneEscrow.onUndecided, ()), 0);
    }

    function _submitCall(string memory name) internal view returns (bytes memory) {
        return abi.encodeCall(coordinator.submit, (project[name], 0, keccak256("evidence"), "ipfs://evidence"));
    }

    function _settleCall(string memory name) internal view returns (bytes memory) {
        return abi.encodeCall(coordinator.settle, (project[name], 0, 1));
    }

    function _decideCall(string memory name, IReviewCoordinator.Decision decision)
        internal
        view
        returns (bytes memory)
    {
        return abi.encodeCall(coordinator.decide, (project[name], 0, 1, decision, keccak256("report"), "ipfs://report"));
    }

    function _reviewerCall(string memory name) internal view returns (bytes memory) {
        return abi.encodeCall(coordinator.requestReviewer, (project[name], 0, 1));
    }

    function _listCoordinator() private {
        address p = address(payer);
        address at = address(coordinator);
        _add("submit", p, at, ETH, _submitCall("working"), 3);
        _add("submit free", p, at, 0, _submitCall("working"), 3);
        _add("submit other", p, at, ETH, _submitCall("working2"), 3);
        _add("submit over a rejection", p, at, 0, _submitCall("heldRejected"), 3);
        _add("requestReviewer", p, at, ETH, _reviewerCall("inReview"), 3);
        _add("requestReviewer just submitted", p, at, ETH, _reviewerCall("working"), 2);
        _add("decide", reviewers[12], at, 0, _decideCall("undecided", APPROVED), 3);
        _add("decide unavailable", reviewers[12], at, 0, _decideCall("undecided", UNAVAILABLE), 3);
        _add("settle", p, at, 0, _settleCall("ripe"), 3);
        _add("settle silent", p, at, 0, _settleCall("silent"), 3);
        _add("settle held", p, at, 0, _settleCall("held"), 2);
        _add("settle asked", p, at, 0, _settleCall("asked"), 2);
        _add("settle no panel", p, at, 0, _settleCall("noPanel"), 2);
        _add("settle working", p, at, 0, _settleCall("working"), 2);
        _add("closeBudget", p, at, 0, abi.encodeCall(coordinator.closeBudget, (project["done"])), 3);
        _add("openBudget", p, at, 0, abi.encodeCall(coordinator.openBudget, (project["done"], address(fresh), 1)), 0);
        _add("onChallenge", p, at, 0, abi.encodeCall(coordinator.onChallenge, (project["held"], 0, p)), 0);
        bytes memory data =
            abi.encodeCall(coordinator.onVerdict, (project["asked"], 0, 1, IReviewCoordinator.Verdict.Overturned));
        _add("onVerdict", p, at, 0, data, 0);
    }

    function _challengeCall(string memory name) internal view returns (bytes memory) {
        return abi.encodeCall(court.challenge, (project[name], 0, keccak256("claim"), "ipfs://claim"));
    }

    function _listCourt() private {
        address p = address(payer);
        address at = address(court);
        _add("challenge", p, at, ETH, _challengeCall("held"), 3);
        _add("challenge free by another", address(fresh), at, 0, _challengeCall("held"), 3);
        _add("challenge a rejection", p, at, ETH, _challengeCall("heldRejected"), 3);
        _add("requestPanel", p, at, ETH, abi.encodeCall(court.requestPanel, (caseOf["asked"])), 3);
        bytes memory data = abi.encodeCall(court.addEvidence, (caseOf["asked"], keccak256("copy"), "ipfs://copy"));
        _add("addEvidence", p, at, 0, data, 1);
        data = abi.encodeCall(court.commit, (caseOf["sealing"], keccak256("sealed")));
        _add("commit", reviewers[5], at, 0, data, 3);
        data = abi.encodeCall(court.reveal, (caseOf["open"], 1, _salt(reviewers[5])));
        _add("reveal", reviewers[5], at, 0, data, 3);
        _add("settle case", p, at, 0, abi.encodeCall(court.settle, (caseOf["noPanel"])), 3);
        _add("settle case asked", p, at, 0, abi.encodeCall(court.settle, (caseOf["asked"])), 2);
        // The case that the challenge under test is about to open.
        _add("settle new case", p, at, 0, abi.encodeCall(court.settle, (court.caseCount())), 2);
        _add("requestPanel new case", p, at, ETH, abi.encodeCall(court.requestPanel, (court.caseCount())), 2);
    }

    // ---------------------------------------------------------------- the whole visible state in one number

    function _mix(bytes32 sum, address target, bytes memory data) private view returns (bytes32) {
        (bool ok, bytes memory result) = target.staticcall(data);
        return keccak256(abi.encode(sum, ok, result));
    }

    function _digest() internal view returns (bytes32 sum) {
        sum = _digestPool();
        for (uint256 i = 0; i < ids.length; ++i) {
            sum = _digestProject(sum, ids[i]);
        }
        sum = _digestProject(sum, keccak256(abi.encode(address(payer), keccak256("nested"))));
        sum = _digestProject(sum, keccak256(abi.encode(address(payer), keccak256("outer"))));
        uint256 cases = court.caseCount();
        for (uint256 i = 0; i < cases; ++i) {
            sum = _mix(sum, address(court), abi.encodeCall(court.getCase, (i)));
        }
        sum = _mix(sum, address(credential), abi.encodeWithSignature("balanceOf(address)", address(payer)));
        for (uint256 i = 0; i < reviewers.length; ++i) {
            sum = _digestWallet(sum, reviewers[i]);
        }
        address[9] memory others = [
            address(payer),
            address(fresh),
            plainCreator,
            plainFunder,
            BURN,
            address(pool),
            address(coordinator),
            address(court),
            address(registry)
        ];
        for (uint256 i = 0; i < 9; ++i) {
            sum = _digestWallet(sum, others[i]);
        }
    }

    function _digestWallet(bytes32 sum, address who) private view returns (bytes32) {
        return keccak256(abi.encode(sum, who.balance, token.balanceOf(who), pool.credit(who)));
    }

    function _digestPool() private view returns (bytes32 sum) {
        uint256 draws = pool.drawCount();
        sum = keccak256(
            abi.encode(
                draws,
                pool.head(),
                pool.liveSeats(),
                pool.walletCount(),
                pool.funds(address(coordinator)),
                pool.funds(address(court))
            )
        );
        for (uint256 i = 0; i < draws; ++i) {
            sum = _mix(sum, address(pool), abi.encodeCall(pool.drawResult, (i)));
        }
        for (uint256 i = 0; i < 18; ++i) {
            sum = _mix(sum, address(pool), abi.encodeCall(pool.seat, (i)));
        }
    }

    function _digestProject(bytes32 sum, bytes32 id) private view returns (bytes32) {
        address at = registry.escrowOf(id);
        sum = keccak256(abi.encode(sum, at, coordinator.budget(id), coordinator.openAttempts(id)));
        for (uint256 i = 1; i <= 2; ++i) {
            sum = _mix(sum, address(coordinator), abi.encodeCall(coordinator.attempts, (id, 0, i)));
        }
        if (at == address(0)) return sum;
        MilestoneEscrow e = MilestoneEscrow(at);
        sum = keccak256(abi.encode(sum, e.state(), e.stage(), e.approved(), e.current(), e.attempt(), e.strikes()));
        sum = keccak256(abi.encode(sum, e.workDeadline(), e.stageSince(), e.challengedAt(), e.result(0, 1)));
        sum = keccak256(abi.encode(sum, e.raised(), e.creatorCredit(), e.refundPool(), token.balanceOf(at)));
        return keccak256(abi.encode(sum, e.contributionOf(address(payer)), e.contributionOf(address(fresh))));
    }

    // ---------------------------------------------------------------- the check

    function _send(Call memory c) internal returns (bool ok) {
        (ok,) = c.actor.exec(c.target, c.value, c.data);
    }

    struct Reference {
        uint256 start;
        bytes32 untouched;
        bytes32 alone;
        bytes32 outerFirst;
        bytes32 innerFirst;
        bool outerFirstWorks;
        bool innerFirstWorks;
        /// @dev The guarded contract that is running while the nested call is made.
        address onStack;
        /// @dev Nest in the token transfer, before and after the move, instead of in the ETH refund.
        bool withToken;
    }

    function _nestEverything(Call memory outer, bool withToken, address onStack) internal {
        _nestRange(outer, withToken, onStack, 0, inner.length);
    }

    /// @dev A part of the list, for an outer call that is too heavy to do all of them in one test.
    function _nestRange(Call memory outer, bool withToken, address onStack, uint256 from, uint256 to) internal {
        Reference memory r;
        (r.withToken, r.onStack) = (withToken, onStack);
        r.start = vmx.snapshotState();
        r.untouched = _digest();
        _yes(_send(outer), "outer call works alone");
        r.alone = _digest();
        vmx.revertToState(r.start);
        _yes(r.alone != r.untouched, "outer call changes something");
        uint256 nested;
        for (uint256 i = from; i < to; ++i) {
            // An external call, so that the memory of one round is given back.
            nested += this.round(outer, i, r);
        }
        _yes(nested > 0, "some nested calls were accepted, so the comparison was used");
    }

    function round(Call memory outer, uint256 index, Reference memory r) external returns (uint256 accepted) {
        Call memory c = inner[index];
        r.innerFirstWorks = _send(c);
        if (r.innerFirstWorks != c.valid) revert(string.concat("prepared world is wrong for: ", c.name));
        r.innerFirstWorks = _send(outer) && r.innerFirstWorks;
        r.innerFirst = _digest();
        vmx.revertToState(r.start);
        _send(outer);
        r.outerFirstWorks = _send(c);
        r.outerFirst = _digest();
        vmx.revertToState(r.start);
        if (!r.withToken) return _nestOnce(outer, c, r, 0);
        return _nestOnce(outer, c, r, 1) + _nestOnce(outer, c, r, 2);
    }

    /// @param way 0: while ETH comes back; 1: before the tokens move; 2: after the tokens moved.
    function _nestOnce(Call memory outer, Call memory c, Reference memory r, uint256 way)
        private
        returns (uint256 accepted)
    {
        if (way == 0) payer.arm(c.actor, c.target, c.value, c.data);
        else HookToken(address(token)).arm(c.actor, c.target, c.value, c.data, way == 1);
        string memory pair = string.concat(outer.name, " / ", c.name);
        bool mustBeGuarded = c.guarded && c.target == r.onStack;
        if (!_send(outer)) {
            // The guard refuses only the nested call, and the actor swallows that. So the outer call goes on.
            _named(!mustBeGuarded, "the outer call failed instead of the nested one: ", pair);
            _named(_digest() == r.untouched, "a refused outer call left traces: ", pair);
        } else {
            bytes32 state = _digest();
            (uint256 runs, bool worked, bytes memory answer) = _nestedResult(way);
            _named(runs == 1, "the nested call did not run: ", pair);
            if (worked) {
                accepted = 1;
                bool same = (r.outerFirstWorks && state == r.outerFirst) || (r.innerFirstWorks && state == r.innerFirst);
                _named(same, "nesting gives a state that no order gives: ", pair);
            } else {
                _named(state == r.alone, "a refused nested call left traces: ", pair);
            }
            if (mustBeGuarded) {
                _named(!worked && bytes4(answer) == GUARD, "not stopped by the guard: ", pair);
            }
        }
        vmx.revertToState(r.start);
    }

    function _nestedResult(uint256 way) private view returns (uint256 runs, bool worked, bytes memory answer) {
        if (way == 0) return (payer.runs(), payer.worked(), payer.answer());
        HookToken hook = HookToken(address(token));
        return (hook.runs(), hook.worked(), hook.answer());
    }

    function _named(bool good, string memory what, string memory pair) private pure {
        if (!good) revert(string.concat(what, pair));
    }

    function _outer(string memory name, address actor, address target, uint256 value, bytes memory data)
        internal
        pure
        returns (Call memory)
    {
        return Call(name, Puppet(payable(actor)), target, value, data, true, true);
    }
}
