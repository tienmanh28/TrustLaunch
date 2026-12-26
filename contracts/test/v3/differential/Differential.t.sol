// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {V3Base} from "../base/V3Base.sol";
import {IScenarioBatch, ScenarioBatches} from "./ScenarioData.sol";

/// @notice Plays every scenario of simulation/v3_scenarios.py on the real contracts and compares each balance and
/// each result with what the Python ledger says, to the smallest unit.
/// @dev The scenarios are Solidity source, not JSON, because foundry.toml gives tests no right to read files.
contract DifferentialTest is V3Base {
    /// @dev Same order as OPS in simulation/v3_scenarios.py.
    enum Op {
        Skip,
        Stake,
        Create,
        Contribute,
        Submit,
        RequestReviewer,
        Word,
        Process,
        Drawn,
        Decide,
        Challenge,
        RequestPanel,
        Commit,
        Reveal,
        CourtSettle,
        Settle,
        Finalize,
        Expire,
        TopUp,
        Exit,
        Withdraw,
        Refund,
        CloseBudget,
        Claim,
        WithdrawSeat,
        Broken,
        Check,
        EarlyWithdrawal
    }

    /// @dev Reads the packed numbers one after the other.
    struct Reader {
        bytes data;
        uint256 at;
    }

    uint256 internal constant FIRST_SEAT_WALLET = 5;
    uint256 internal constant NOT_ACTIVE = 9;
    uint256 internal constant COUNT_OF_TESTS = 40;
    uint256 internal constant FEE_FOR_DRAW = 0.01 ether;

    bytes32 internal projectId;
    MilestoneEscrow internal escrow;
    IMilestoneEscrow.Terms[] internal plan;
    uint256 internal funding;

    function setUp() public {
        _deploy();
    }

    // ---------------------------------------------------------------- running

    function _runBatch(uint256 batch) internal {
        (uint256 first, uint256 count, bytes memory data) = ScenarioBatches.open(batch).get();
        assertEq(this.run(first, count, data), count);
    }

    /// @dev External so that a test can also see how it fails.
    function run(uint256 first, uint256 count, bytes memory data) external returns (uint256 played) {
        Reader memory r = Reader(data, 0);
        while (r.at < data.length) {
            uint256 clean = vmx.snapshotState();
            _play(string.concat("scenario ", vmx.toString(first + played)), r);
            require(vmx.revertToState(clean), "the state was not restored");
            ++played;
        }
        require(played == count, "the batch does not hold the number of scenarios it declares");
    }

    function _play(string memory name, Reader memory r) internal {
        uint256 milestones = _next(r);
        uint256[] memory amounts = _take(r, milestones);
        uint256[] memory work = _take(r, milestones);
        for (uint256 i = 0; i < milestones; ++i) {
            plan.push(IMilestoneEscrow.Terms(uint128(amounts[i]), uint64(work[i])));
        }
        funding = _next(r);
        uint256[] memory owners = _take(r, _next(r));
        for (uint256 i = 0; i < owners.length; ++i) {
            _seat(_wallet(owners[i]));
        }

        uint256 steps = _next(r);
        for (uint256 i = 0; i < steps; ++i) {
            uint256 op = _next(r);
            uint256[] memory args = _take(r, _next(r));
            // Only to add the scenario and the step to the message: every failure still fails the test.
            try this.step(Op(op), args) {}
            catch (bytes memory reason) {
                revert(string.concat(name, " step ", vmx.toString(i), " op ", vmx.toString(op), ": ", _text(reason)));
            }
        }
        try this.compare(r.data, r.at) returns (uint256 end) {
            r.at = end;
        } catch (bytes memory reason) {
            revert(string.concat(name, " at the end: ", _text(reason)));
        }
    }

    /// @dev One transaction (or one wait, or one comparison) of the script.
    function step(Op op, uint256[] memory a) external {
        require(msg.sender == address(this), "only for run()");
        if (op == Op.Skip) _skip(a[0]);
        else if (op == Op.Stake) _seat(_wallet(a[0]));
        else if (op == Op.Create) _create();
        else if (op == Op.Contribute) _fund(escrow, _wallet(a[0]), a[1]);
        else if (op == Op.Submit) _submitAs(a[0]);
        else if (op == Op.RequestReviewer) _requestReviewer();
        else if (op == Op.Word) _word(a[0], a[1]);
        else if (op == Op.Process) pool.processDraws(a[0]);
        else if (op == Op.Drawn) _drawn(a);
        else if (op == Op.Decide) _decideAs(_wallet(a[0]), IReviewCoordinator.Decision(a[1]));
        else if (op == Op.Challenge) _challengeAs(_wallet(a[0]), a[1]);
        else if (op == Op.RequestPanel) _requestPanel(a[0], _wallet(a[1]));
        else if (op == Op.Commit) _commit(a[0], _wallet(a[1]), uint8(a[2]));
        else if (op == Op.Reveal) _reveal(a[0], _wallet(a[1]), uint8(a[2]));
        else if (op == Op.CourtSettle) court.settle(a[0]);
        else if (op == Op.Settle) coordinator.settle(projectId, a[0], a[1]);
        else if (op == Op.Finalize) escrow.finalize();
        else if (op == Op.Expire) escrow.expire();
        else if (op == Op.CloseBudget) coordinator.closeBudget(projectId);
        else if (op == Op.Broken) wrapper.setBroken(a[0] == 1);
        else if (op == Op.Check) _compareProject(a);
        else if (op == Op.Withdraw) _withdraw();
        else if (op == Op.Refund) _refund(_wallet(a[0]));
        else if (op == Op.Claim) _claim(_wallet(a[0]));
        else if (op == Op.TopUp) _topUp(a[0]);
        else if (op == Op.Exit) _exit(a[0]);
        else if (op == Op.WithdrawSeat) _withdrawSeat(a[0]);
        else if (op == Op.EarlyWithdrawal) _earlyWithdrawal(a[0]);
        else revert("unknown step");
    }

    function _wallet(uint256 i) internal view returns (address) {
        if (i == 0) return creator;
        if (i == 1) return stranger;
        if (i < FIRST_SEAT_WALLET) return address(uint160(0xF0001 + i - 2));
        return address(uint160(0xA0001 + i - FIRST_SEAT_WALLET));
    }

    function _create() internal {
        _give(creator, 80 * UNIT * plan.length);
        vm.prank(creator);
        address at;
        (projectId, at) =
            registry.createProject("differential", "ipfs://meta", keccak256("meta"), uint64(_now() + funding), plan);
        escrow = MilestoneEscrow(at);
    }

    /// @dev Mode 0 sends no ETH, 1 buys the draw, 2 first tries to buy it from a broken wrapper: that must fail as a
    /// whole, and the same step without ETH must then work (spec 2.6).
    function _submitAs(uint256 mode) internal {
        uint256 milestone = escrow.current();
        if (mode == 2) {
            vm.prank(creator);
            (bool ok,) = address(coordinator).call{value: FEE_FOR_DRAW}(
                abi.encodeCall(coordinator.submit, (projectId, milestone, keccak256("evidence"), "ipfs://evidence"))
            );
            require(!ok, "submit bought a draw from a broken wrapper");
        }
        vm.prank(creator);
        coordinator.submit{value: mode == 1 ? FEE_FOR_DRAW : 0}(
            projectId, milestone, keccak256("evidence"), "ipfs://evidence"
        );
    }

    function _requestReviewer() internal {
        (uint256 milestone, uint256 attempt) = (escrow.current(), escrow.attempt());
        coordinator.requestReviewer{value: FEE_FOR_DRAW}(projectId, milestone, attempt);
    }

    function _requestPanel(uint256 caseId, address who) internal {
        vmx.deal(who, who.balance + FEE_FOR_DRAW);
        vm.prank(who);
        court.requestPanel{value: FEE_FOR_DRAW}(caseId);
    }

    function _decideAs(address reviewer, IReviewCoordinator.Decision decision) internal {
        (uint256 milestone, uint256 attempt) = (escrow.current(), escrow.attempt());
        vm.prank(reviewer);
        coordinator.decide(projectId, milestone, attempt, decision, keccak256("report"), "ipfs://report");
    }

    function _challengeAs(address who, uint256 mode) internal {
        uint256 milestone = escrow.current();
        uint256 expectedCase = court.caseCount();
        _give(who, 75 * UNIT);
        if (mode == 2) {
            vm.prank(who);
            (bool ok,) = address(court).call{value: FEE_FOR_DRAW}(
                abi.encodeCall(court.challenge, (projectId, milestone, keccak256("claim"), "ipfs://claim"))
            );
            require(!ok, "challenge bought a draw from a broken wrapper");
        }
        vm.prank(who);
        uint256 caseId = court.challenge{value: mode == 1 ? FEE_FOR_DRAW : 0}(
            projectId, milestone, keccak256("claim"), "ipfs://claim"
        );
        _same("case number", caseId, expectedCase);
    }

    function _withdraw() internal {
        vm.prank(creator);
        escrow.withdraw();
    }

    function _refund(address who) internal {
        vm.prank(who);
        escrow.refund();
    }

    function _claim(address who) internal {
        vm.prank(who);
        pool.claim();
    }

    function _topUp(uint256 id) internal {
        IReviewerPool.Seat memory s = pool.seat(id);
        _give(s.owner, 240 * UNIT - s.balance - s.reserve);
        vm.prank(s.owner);
        pool.topUp(id);
    }

    function _exit(uint256 id) internal {
        address owner = pool.seatOwner(id);
        vm.prank(owner);
        pool.requestExit(id);
    }

    function _withdrawSeat(uint256 id) internal {
        address owner = pool.seatOwner(id);
        vm.prank(owner);
        pool.withdrawSeat(id);
    }

    function _earlyWithdrawal(uint256 id) internal {
        address owner = pool.seatOwner(id);
        vm.expectRevert(IReviewerPool.TooEarly.selector);
        vm.prank(owner);
        pool.withdrawSeat(id);
    }

    // ---------------------------------------------------------------- comparing

    /// @dev a: draw, status, then the seats in the order in which Python picked them. The draw ended just now.
    function _drawn(uint256[] memory a) internal view {
        (IReviewerPool.Status status, uint64 resolvedAt, uint32[] memory seats) = pool.drawResult(a[0]);
        _same("status of draw", a[0], uint256(status), a[1]);
        _same("time of draw", a[0], resolvedAt, _now());
        _same("seats found by draw", a[0], seats.length, a.length - 2);
        for (uint256 i = 0; i < seats.length; ++i) {
            _same("drawn seat, place", i, seats[i], a[i + 2]);
        }
    }

    function _compareProject(uint256[] memory a) internal view {
        bool active = escrow.state() == IMilestoneEscrow.ProjectState.Active;
        _same("project state", uint256(escrow.state()), a[0]);
        _same("stage", active ? uint256(escrow.stage()) : NOT_ACTIVE, a[1]);
        _same("open milestone", escrow.current(), a[2]);
        _same("attempt", escrow.attempt(), a[3]);
        _same("strikes", escrow.strikes(), a[4]);
        _same("creatorCredit", escrow.creatorCredit(), a[5]);
        _same("refundPool", escrow.refundPool(), a[6]);
        _same("budget", coordinator.budget(projectId), a[7]);
        _same("funds of the coordinator", pool.funds(address(coordinator)), a[7]);
        _same("funds of the court", pool.funds(address(court)), a[8]);
        _same("burned", token.balanceOf(BURN), a[9]);
    }

    /// @notice Compares everything there is once the script is over.
    function compare(bytes memory data, uint256 at) external view returns (uint256) {
        Reader memory r = Reader(data, at);
        _same("raised", escrow.raised(), _next(r));
        _same("tokens of the escrow", token.balanceOf(address(escrow)), _next(r));
        _same("tokens of the pool", token.balanceOf(address(pool)), _next(r));
        _same("open attempts", coordinator.openAttempts(projectId), _next(r));
        _same("number of draws", pool.drawCount(), _next(r));
        _same("head of the queue", pool.head(), _next(r));
        _same("tokens of the coordinator", token.balanceOf(address(coordinator)), 0);
        _same("tokens of the court", token.balanceOf(address(court)), 0);
        _same("ETH left in the pool", address(pool).balance, 0);
        _same("ETH left in the coordinator", address(coordinator).balance, 0);
        _same("ETH left in the court", address(court).balance, 0);

        uint256 count = _next(r);
        for (uint256 i = 0; i < count; ++i) {
            _same("tokens of wallet", i, token.balanceOf(_wallet(i)), _next(r));
            _same("credit of wallet", i, pool.credit(_wallet(i)), _next(r));
        }
        count = _next(r);
        for (uint256 i = 0; i < count; ++i) {
            IReviewerPool.Seat memory s = pool.seat(i);
            _same("balance of seat", i, s.balance, _next(r));
            _same("reserve of seat", i, s.reserve, _next(r));
            _same("reviewing of seat", i, s.reviewing ? 1 : 0, _next(r));
            _same("duties of seat", i, s.duties, _next(r));
        }
        count = _next(r);
        for (uint256 i = 0; i < count; ++i) {
            _compareAttempt(_take(r, 9));
        }
        count = _next(r);
        _same("number of cases", court.caseCount(), count);
        for (uint256 i = 0; i < count; ++i) {
            IAppealCourt.Case memory c = court.getCase(i);
            _same("settled flag of case", i, c.settled ? 1 : 0, _next(r));
            for (uint256 j = 0; j < 3; ++j) {
                _same("vote in case", i, c.votes[j], _next(r));
            }
        }
        _compareProject(_take(r, 10));
        return r.at;
    }

    /// @dev e: milestone, attempt, result, wallet of the reviewer + 1, decision, settled, challenged, verdict in,
    /// overturned. The number in a message is 10 * milestone + attempt.
    function _compareAttempt(uint256[] memory e) internal view {
        uint256 at = 10 * e[0] + e[1];
        _same("result of attempt", at, uint256(escrow.result(e[0], e[1])), e[2]);
        address reviewer = coordinator.reviewerOf(projectId, e[0], e[1]);
        _same("reviewer of attempt", at, uint160(reviewer), e[3] == 0 ? 0 : uint160(_wallet(e[3] - 1)));
        (, IReviewCoordinator.Decision decision, bool settled, bool challenged, bool verdictIn, bool overturned,,) =
            coordinator.attempts(projectId, e[0], e[1]);
        _same("decision of attempt", at, uint256(decision), e[4]);
        _same("settled flag of attempt", at, settled ? 1 : 0, e[5]);
        _same("challenged flag of attempt", at, challenged ? 1 : 0, e[6]);
        _same("verdict flag of attempt", at, verdictIn ? 1 : 0, e[7]);
        _same("overturned flag of attempt", at, overturned ? 1 : 0, e[8]);
    }

    function _same(string memory field, uint256 got, uint256 expected) internal pure {
        if (got == expected) return;
        revert(string.concat(field, ": contract ", vmx.toString(got), ", python ", vmx.toString(expected)));
    }

    function _same(string memory field, uint256 index, uint256 got, uint256 expected) internal pure {
        if (got != expected) _same(string.concat(field, " ", vmx.toString(index)), got, expected);
    }

    // ---------------------------------------------------------------- reading

    /// @dev A byte below 0xE0 is the number itself; otherwise byte - 0xDF bytes follow, big endian.
    function _next(Reader memory r) internal pure returns (uint256 n) {
        n = uint8(r.data[r.at++]);
        if (n < 0xE0) return n;
        uint256 size = n - 0xDF;
        n = 0;
        for (uint256 i = 0; i < size; ++i) {
            n = (n << 8) | uint8(r.data[r.at++]);
        }
    }

    function _take(Reader memory r, uint256 count) internal pure returns (uint256[] memory list) {
        list = new uint256[](count);
        for (uint256 i = 0; i < count; ++i) {
            list[i] = _next(r);
        }
    }

    /// @dev The text of require/revert("..."), or the raw bytes of a custom error in hex.
    function _text(bytes memory reason) internal pure returns (string memory) {
        if (reason.length >= 68 && bytes4(reason) == bytes4(keccak256("Error(string)"))) {
            bytes memory rest = new bytes(reason.length - 4);
            for (uint256 i = 0; i < rest.length; ++i) {
                rest[i] = reason[i + 4];
            }
            return abi.decode(rest, (string));
        }
        bytes memory out = new bytes(2 * reason.length);
        for (uint256 i = 0; i < reason.length; ++i) {
            out[2 * i] = _digit(uint8(reason[i]) >> 4);
            out[2 * i + 1] = _digit(uint8(reason[i]) & 15);
        }
        return string.concat("reverted with 0x", string(out));
    }

    function _digit(uint8 n) internal pure returns (bytes1) {
        return bytes1(n < 10 ? 48 + n : 87 + n);
    }

    // ---------------------------------------------------------------- the tests

    /// @dev Every batch has its own test below, the batches follow each other without a gap, and there are enough.
    /// That a test really plays what its batch declares is asserted in run().
    function test_countOfScenarios() public {
        bytes4[COUNT_OF_TESTS] memory tests = _batchTests();
        assertEq(tests.length, ScenarioBatches.COUNT);
        uint256 total;
        for (uint256 i = 0; i < tests.length; ++i) {
            string memory name = string.concat("test_batch_", i < 10 ? "0" : "", vmx.toString(i), "()");
            require(tests[i] == bytes4(keccak256(bytes(name))), "a batch has no test of its own");
            (uint256 first, uint256 count,) = ScenarioBatches.open(i).get();
            assertEq(first, total);
            total += count;
        }
        assertEq(total, 1040);
    }

    /// @dev One unit more in one expected number must be noticed, with the scenario and the field in the message.
    /// The last number of a batch is the burned amount of its last scenario.
    function test_oneUnitIsNoticed() public {
        (uint256 first, uint256 count, bytes memory data) = ScenarioBatches.open(9).get();
        uint256 burned;
        for (uint256 i = 4; i > 0; --i) {
            burned = (burned << 8) | uint8(data[data.length - i]);
        }
        require(uint8(data[data.length - 5]) == 0xE3 && burned & 0xFF != 0xFF, "pick another batch for this test");
        data[data.length - 1] = bytes1(uint8(data[data.length - 1]) + 1);
        string memory expected = string.concat(
            "scenario ",
            vmx.toString(first + count - 1),
            " at the end: burned: contract ",
            vmx.toString(burned),
            ", python ",
            vmx.toString(burned + 1)
        );
        // Not `vm.expectRevert`: scenarios with a refused step use it themselves, and it cannot be nested.
        try this.run(first, count, data) {
            revert("the wrong number went unnoticed");
        } catch Error(string memory reason) {
            require(keccak256(bytes(reason)) == keccak256(bytes(expected)), reason);
        }
    }

    function _batchTests() internal pure returns (bytes4[COUNT_OF_TESTS] memory s) {
        s[0] = this.test_batch_00.selector;
        s[1] = this.test_batch_01.selector;
        s[2] = this.test_batch_02.selector;
        s[3] = this.test_batch_03.selector;
        s[4] = this.test_batch_04.selector;
        s[5] = this.test_batch_05.selector;
        s[6] = this.test_batch_06.selector;
        s[7] = this.test_batch_07.selector;
        s[8] = this.test_batch_08.selector;
        s[9] = this.test_batch_09.selector;
        s[10] = this.test_batch_10.selector;
        s[11] = this.test_batch_11.selector;
        s[12] = this.test_batch_12.selector;
        s[13] = this.test_batch_13.selector;
        s[14] = this.test_batch_14.selector;
        s[15] = this.test_batch_15.selector;
        s[16] = this.test_batch_16.selector;
        s[17] = this.test_batch_17.selector;
        s[18] = this.test_batch_18.selector;
        s[19] = this.test_batch_19.selector;
        s[20] = this.test_batch_20.selector;
        s[21] = this.test_batch_21.selector;
        s[22] = this.test_batch_22.selector;
        s[23] = this.test_batch_23.selector;
        s[24] = this.test_batch_24.selector;
        s[25] = this.test_batch_25.selector;
        s[26] = this.test_batch_26.selector;
        s[27] = this.test_batch_27.selector;
        s[28] = this.test_batch_28.selector;
        s[29] = this.test_batch_29.selector;
        s[30] = this.test_batch_30.selector;
        s[31] = this.test_batch_31.selector;
        s[32] = this.test_batch_32.selector;
        s[33] = this.test_batch_33.selector;
        s[34] = this.test_batch_34.selector;
        s[35] = this.test_batch_35.selector;
        s[36] = this.test_batch_36.selector;
        s[37] = this.test_batch_37.selector;
        s[38] = this.test_batch_38.selector;
        s[39] = this.test_batch_39.selector;
    }

    function test_batch_00() public {
        _runBatch(0);
    }

    function test_batch_01() public {
        _runBatch(1);
    }

    function test_batch_02() public {
        _runBatch(2);
    }

    function test_batch_03() public {
        _runBatch(3);
    }

    function test_batch_04() public {
        _runBatch(4);
    }

    function test_batch_05() public {
        _runBatch(5);
    }

    function test_batch_06() public {
        _runBatch(6);
    }

    function test_batch_07() public {
        _runBatch(7);
    }

    function test_batch_08() public {
        _runBatch(8);
    }

    function test_batch_09() public {
        _runBatch(9);
    }

    function test_batch_10() public {
        _runBatch(10);
    }

    function test_batch_11() public {
        _runBatch(11);
    }

    function test_batch_12() public {
        _runBatch(12);
    }

    function test_batch_13() public {
        _runBatch(13);
    }

    function test_batch_14() public {
        _runBatch(14);
    }

    function test_batch_15() public {
        _runBatch(15);
    }

    function test_batch_16() public {
        _runBatch(16);
    }

    function test_batch_17() public {
        _runBatch(17);
    }

    function test_batch_18() public {
        _runBatch(18);
    }

    function test_batch_19() public {
        _runBatch(19);
    }

    function test_batch_20() public {
        _runBatch(20);
    }

    function test_batch_21() public {
        _runBatch(21);
    }

    function test_batch_22() public {
        _runBatch(22);
    }

    function test_batch_23() public {
        _runBatch(23);
    }

    function test_batch_24() public {
        _runBatch(24);
    }

    function test_batch_25() public {
        _runBatch(25);
    }

    function test_batch_26() public {
        _runBatch(26);
    }

    function test_batch_27() public {
        _runBatch(27);
    }

    function test_batch_28() public {
        _runBatch(28);
    }

    function test_batch_29() public {
        _runBatch(29);
    }

    function test_batch_30() public {
        _runBatch(30);
    }

    function test_batch_31() public {
        _runBatch(31);
    }

    function test_batch_32() public {
        _runBatch(32);
    }

    function test_batch_33() public {
        _runBatch(33);
    }

    function test_batch_34() public {
        _runBatch(34);
    }

    function test_batch_35() public {
        _runBatch(35);
    }

    function test_batch_36() public {
        _runBatch(36);
    }

    function test_batch_37() public {
        _runBatch(37);
    }

    function test_batch_38() public {
        _runBatch(38);
    }

    function test_batch_39() public {
        _runBatch(39);
    }
}
