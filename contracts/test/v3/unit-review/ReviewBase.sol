// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {Log, V3Base} from "../base/V3Base.sol";

/// @notice Steps, named reads and exact comparisons shared by the review, appeal and attack tests.
abstract contract ReviewBase is V3Base {
    /// @dev One attempt as stored by the Coordinator, so that tests can name the fields.
    struct Attempt {
        uint32 drawPlusOne;
        IReviewCoordinator.Decision decision;
        bool settled;
        bool challenged;
        bool verdictIn;
        bool overturned;
        uint64 submittedAt;
        uint64 requestedAt;
    }

    IReviewCoordinator.Decision internal constant APPROVED = IReviewCoordinator.Decision.Approved;
    IReviewCoordinator.Decision internal constant REJECTED = IReviewCoordinator.Decision.Rejected;
    IReviewCoordinator.Decision internal constant UNAVAILABLE = IReviewCoordinator.Decision.Unavailable;

    /// @dev Twelve mature seats: seat i belongs to reviewers[i] and is entry i of the draw list.
    function _world() internal {
        _deploy();
        _seats(12);
        _skip(7 days);
    }

    // ---------------------------------------------------------------- comparisons that say what differs

    function _eq(uint256 actual, uint256 expected, string memory what) internal pure {
        if (actual != expected) {
            revert(string.concat(what, ": got ", vmx.toString(actual), ", expected ", vmx.toString(expected)));
        }
    }

    function _yes(bool value, string memory what) internal pure {
        require(value, what);
    }

    /// @dev Exactly one recorded log must have this emitter, topics and data.
    function _oneLog(Log[] memory logs, address emitter, bytes32[] memory topics, bytes memory data, string memory what)
        internal
        pure
    {
        uint256 found;
        bytes32 wanted = keccak256(abi.encode(topics, data));
        for (uint256 i = 0; i < logs.length; ++i) {
            if (logs[i].emitter == emitter && keccak256(abi.encode(logs[i].topics, logs[i].data)) == wanted) ++found;
        }
        _eq(found, 1, what);
    }

    function _topics(bytes32 a, bytes32 b) internal pure returns (bytes32[] memory list) {
        list = new bytes32[](2);
        (list[0], list[1]) = (a, b);
    }

    function _topics(bytes32 a, bytes32 b, bytes32 c) internal pure returns (bytes32[] memory list) {
        list = new bytes32[](3);
        (list[0], list[1], list[2]) = (a, b, c);
    }

    function _uri(uint256 length) internal pure returns (string memory) {
        bytes memory text = new bytes(length);
        for (uint256 i = 0; i < length; ++i) {
            text[i] = "u";
        }
        return string(text);
    }

    /// @dev For the few refusals where the spec does not say which of two errors comes first.
    function _refused(address target, bytes memory data, bytes4 expected) internal {
        (bool ok, bytes memory reason) = target.call(data);
        _yes(!ok, "call must be refused");
        _yes(reason.length == 4 && bytes4(reason) == expected, "refused with another error");
    }

    // ---------------------------------------------------------------- reads

    function _attempt(bytes32 id, uint256 milestone, uint256 number) internal view returns (Attempt memory a) {
        (a.drawPlusOne, a.decision, a.settled, a.challenged, a.verdictIn, a.overturned, a.submittedAt, a.requestedAt) =
            coordinator.attempts(id, milestone, number);
    }

    function _result(MilestoneEscrow escrow, uint256 milestone, uint256 number, IMilestoneEscrow.Result expected)
        internal
        view
    {
        _eq(uint256(escrow.result(milestone, number)), uint256(expected), "result");
    }

    function _stage(MilestoneEscrow escrow, IMilestoneEscrow.Stage expected) internal view {
        _eq(uint256(escrow.stage()), uint256(expected), "stage");
    }

    function _state(MilestoneEscrow escrow, IMilestoneEscrow.ProjectState expected) internal view {
        _eq(uint256(escrow.state()), uint256(expected), "state");
    }

    function _status(uint256 draw, IReviewerPool.Status expected) internal view {
        (IReviewerPool.Status status,,) = pool.drawResult(draw);
        _eq(uint256(status), uint256(expected), "draw status");
    }

    function _resolvedAt(uint256 draw) internal view returns (uint256 at) {
        (, at,) = pool.drawResult(draw);
    }

    /// @dev Everything the pool owes to seats, modules and to the wallets that these tests ever credit.
    function _owed() internal view virtual returns (uint256 sum) {
        for (uint256 i = 0; i < 64; ++i) {
            IReviewerPool.Seat memory s = _seatOrEmpty(i);
            sum += uint256(s.balance) + s.reserve;
        }
        for (uint256 i = 0; i < reviewers.length; ++i) {
            sum += pool.credit(reviewers[i]);
        }
        sum += pool.credit(creator) + pool.credit(funder) + pool.credit(stranger);
        sum += pool.funds(address(coordinator)) + pool.funds(address(court));
    }

    /// @dev Seats beyond the last one may revert or read as empty; both mean that nothing is owed there.
    function _seatOrEmpty(uint256 i) private view returns (IReviewerPool.Seat memory s) {
        (bool ok, bytes memory data) = address(pool).staticcall(abi.encodeCall(IReviewerPool.seat, (i)));
        if (ok) s = abi.decode(data, (IReviewerPool.Seat));
    }

    /// @dev Money in equals money out: the pool holds exactly what it owes. Holds when nobody sent tokens by mistake.
    function _balanced() internal view {
        _eq(token.balanceOf(address(pool)), _owed(), "pool tokens against pool debts");
    }

    // ---------------------------------------------------------------- steps

    /// @dev A funded project with one milestone of 500.
    function _one() internal returns (bytes32 id, MilestoneEscrow escrow) {
        return _funded(_amounts(500 * UNIT));
    }

    /// @dev Submit and draw the owner of live[index].
    function _drawn(bytes32 id, MilestoneEscrow escrow, uint256 index) internal returns (uint256 draw) {
        uint256 snapshot = pool.liveSeats();
        draw = _submit(id, escrow);
        _yes(_word(draw, _wordFor(index, snapshot)), "callback");
        _process();
        _status(draw, IReviewerPool.Status.Found);
    }

    function _submitFree(bytes32 id, MilestoneEscrow escrow) internal {
        uint256 milestone = escrow.current();
        vm.prank(creator);
        coordinator.submit(id, milestone, keccak256("evidence"), "ipfs://evidence");
    }

    function _held(bytes32 id, MilestoneEscrow escrow, uint256 index, bool approve) internal {
        _drawn(id, escrow, index);
        _decide(id, escrow, approve ? APPROVED : REJECTED);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
    }

    /// @dev Challenge as `who`, draw live[a], live[b], live[c].
    function _panel(bytes32 id, MilestoneEscrow escrow, address who, uint256[3] memory index)
        internal
        returns (uint256 caseId)
    {
        uint256 draw;
        uint256 snapshot = pool.liveSeats();
        (caseId, draw) = _challenge(id, escrow, who);
        _yes(_word(draw, _wordFor(index, snapshot)), "callback");
        _process();
        _status(draw, IReviewerPool.Status.Found);
    }

    function _challengeFree(bytes32 id, MilestoneEscrow escrow, address who) internal returns (uint256 caseId) {
        uint256 milestone = escrow.current();
        _give(who, 75 * UNIT);
        vm.prank(who);
        caseId = court.challenge(id, milestone, keccak256("claim"), "ipfs://claim");
    }

    /// @dev Seal at once, wait for the end of sealing, open. A vote of 0 stays silent. Does not settle.
    function _vote(uint256 caseId, uint8[3] memory votes) internal {
        address[3] memory jurors = _jurors(caseId);
        for (uint256 i = 0; i < 3; ++i) {
            _commit(caseId, jurors[i], votes[i]);
        }
        vm.warp(_sealEnd(caseId) + 1);
        for (uint256 i = 0; i < 3; ++i) {
            _reveal(caseId, jurors[i], votes[i]);
        }
    }

    /// @dev From the spec: max(resolvedAt + 2 days, end of the public days).
    function _sealEnd(uint256 caseId) internal view returns (uint256 end) {
        end = _resolvedAt(court.getCase(caseId).drawPlusOne - 1) + 2 days;
        uint256 publicEnd = court.getCase(caseId).publicUntil;
        if (publicEnd > end) end = publicEnd;
    }

    /// @dev Vote, wait for the end of opening when somebody was silent, and settle.
    function _judge(uint256 caseId, uint8[3] memory votes) internal {
        _vote(caseId, votes);
        if (votes[0] == 0 || votes[1] == 0 || votes[2] == 0) vm.warp(_sealEnd(caseId) + 1 days + 1);
        court.settle(caseId);
    }

    /// @dev Lets the last draw die: no word for more than 24 hours.
    function _silence(uint256 draw) internal {
        _skip(1 days + 1);
        _process();
        _status(draw, IReviewerPool.Status.Failed);
    }
}
