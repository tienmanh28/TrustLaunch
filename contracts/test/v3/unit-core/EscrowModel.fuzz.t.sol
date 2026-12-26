// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {EscrowTestBase} from "./EscrowTestBase.sol";

/// @notice A second escrow written from the spec, without money transfers, run side by side with the real one.
/// Random calls at random times must give the same answer, the same error and the same state in both.
contract EscrowModelFuzzTest is EscrowTestBase {
    enum S {
        Funding,
        Active,
        Refundable,
        Completed
    }
    enum G {
        Working,
        InReview,
        Held,
        Challenged
    }
    enum R {
        None,
        Released,
        Rejected,
        ApprovalOverturned,
        RejectionOverturned,
        Undecided
    }

    struct Model {
        S state;
        G stage;
        bool approved;
        uint256 current;
        uint256 attempt;
        uint256 strikes;
        uint256 workDeadline;
        uint256 stageSince;
        uint256 challengedAt;
        uint256 raised;
        uint256 released;
        uint256 credit;
        uint256 refundPool;
        uint256 share;
    }

    uint256 private constant GOAL_3 = 450e6;
    Model private m;
    mapping(uint256 => mapping(uint256 => R)) private results;
    uint256[3] private amounts = [uint256(100e6), 150e6, 200e6];
    uint256[3] private works = [uint256(5 days), 20 days, 9 days];

    function setUp() public {
        _setUpToken();
        uint256[] memory list = new uint256[](3);
        for (uint256 i = 0; i < 3; ++i) {
            list[i] = amounts[i];
        }
        IMilestoneEscrow.Terms[] memory terms = _terms(list);
        for (uint256 i = 0; i < 3; ++i) {
            terms[i].workDuration = uint64(works[i]);
        }
        escrow = new MilestoneEscrow(creator, COORD, IERC20(address(token)), uint64(START + 30 days), terms);
        _wallet(funder, 1000e6);
    }

    // ---------------------------------------------------------------- the model

    function _refundable() private {
        m.state = S.Refundable;
        m.refundPool = m.raised - m.released;
    }

    function _end(R result) private {
        results[m.current][m.attempt] = result;
        if (result == R.Rejected || result == R.ApprovalOverturned) ++m.strikes;
        if (m.strikes == 3 || m.attempt == 4) return _refundable();
        m.stage = G.Working;
        if (_now() + 7 days > m.workDeadline) m.workDeadline = _now() + 7 days;
    }

    function _contribute(uint256 amount) private returns (bytes4) {
        if (m.state != S.Funding) return IMilestoneEscrow.WrongState.selector;
        if (_now() > START + 30 days) return IMilestoneEscrow.TooLate.selector;
        uint256 taken = amount < GOAL_3 - m.raised ? amount : GOAL_3 - m.raised;
        m.raised += taken;
        m.share += taken;
        if (m.raised == GOAL_3) {
            m.state = S.Active;
            m.workDeadline = _now() + works[0];
        }
        return 0;
    }

    function _submitModel() private returns (bytes4) {
        if (m.state != S.Active) return IMilestoneEscrow.WrongState.selector;
        if (m.stage == G.Held && !m.approved) {
            // The third strike or the fourth attempt cannot be passed this way.
            if (m.strikes == 2 || m.attempt == 4) return IMilestoneEscrow.WrongState.selector;
            _end(R.Rejected);
        }
        if (m.stage != G.Working) return IMilestoneEscrow.WrongState.selector;
        if (_now() > m.workDeadline) return IMilestoneEscrow.TooLate.selector;
        ++m.attempt;
        m.challengedAt = 0;
        m.stageSince = _now();
        m.stage = G.InReview;
        return 0;
    }

    function _decideModel(bool approve) private returns (bytes4) {
        if (m.state != S.Active || m.stage != G.InReview) return IMilestoneEscrow.WrongState.selector;
        if (_now() > m.stageSince + 20 days) return IMilestoneEscrow.TooLate.selector;
        m.approved = approve;
        m.stage = G.Held;
        m.stageSince = _now();
        return 0;
    }

    function _challengeModel() private returns (bytes4) {
        if (m.state != S.Active || m.stage != G.Held || m.challengedAt != 0) {
            return IMilestoneEscrow.WrongState.selector;
        }
        if (_now() > m.stageSince + 3 days) return IMilestoneEscrow.TooLate.selector;
        m.stage = G.Challenged;
        m.challengedAt = _now();
        return 0;
    }

    function _verdictModel(bool upheld) private returns (bytes4) {
        if (m.state != S.Active || m.stage != G.Challenged) return IMilestoneEscrow.WrongState.selector;
        if (_now() > m.challengedAt + 10 days) return IMilestoneEscrow.TooLate.selector;
        if (m.approved && upheld) m.stage = G.Held;
        else if (m.approved) _end(R.ApprovalOverturned);
        else _end(upheld ? R.Rejected : R.RejectionOverturned);
        return 0;
    }

    function _undecidedModel() private returns (bytes4) {
        if (m.state != S.Active || (m.stage != G.InReview && m.stage != G.Challenged)) {
            return IMilestoneEscrow.WrongState.selector;
        }
        _end(R.Undecided);
        return 0;
    }

    function _finalizeModel() private returns (bytes4) {
        if (m.state != S.Active || m.stage != G.Held) return IMilestoneEscrow.WrongState.selector;
        if (_now() <= m.stageSince + 3 days) return IMilestoneEscrow.TooEarly.selector;
        if (!m.approved) {
            _end(R.Rejected);
            return 0;
        }
        results[m.current][m.attempt] = R.Released;
        m.credit += amounts[m.current];
        m.released += amounts[m.current];
        if (m.current == 2) {
            m.state = S.Completed;
            return 0;
        }
        ++m.current;
        m.attempt = 0;
        m.strikes = 0;
        m.stage = G.Working;
        m.workDeadline = _now() + works[m.current];
        return 0;
    }

    function _expireModel() private returns (bytes4) {
        if (m.state == S.Funding) {
            if (_now() <= START + 30 days) return IMilestoneEscrow.TooEarly.selector;
            _refundable();
            return 0;
        }
        if (m.state != S.Active || m.stage == G.Held) return IMilestoneEscrow.WrongState.selector;
        uint256 limit = m.workDeadline;
        if (m.stage == G.InReview) limit = m.stageSince + 20 days;
        if (m.stage == G.Challenged) limit = m.challengedAt + 10 days;
        if (_now() <= limit) return IMilestoneEscrow.TooEarly.selector;
        if (m.stage == G.Working) _refundable();
        else _end(R.Undecided);
        return 0;
    }

    function _withdrawModel() private returns (bytes4) {
        if (m.credit == 0) return IMilestoneEscrow.NothingToDo.selector;
        m.credit = 0;
        return 0;
    }

    function _refundModel() private returns (bytes4) {
        if (m.state != S.Refundable) return IMilestoneEscrow.WrongState.selector;
        if (m.share == 0) return IMilestoneEscrow.NothingToDo.selector;
        m.share = 0;
        m.refundPool = 0;
        return 0;
    }

    // ---------------------------------------------------------------- the comparison

    function _step(uint256 kind) private {
        address who = COORD;
        bytes memory data;
        bytes4 expected;
        if (kind == 0) {
            (who, data) = (funder, abi.encodeCall(escrow.contribute, (230e6)));
            expected = _contribute(230e6);
        } else if (kind == 1) {
            (data, expected) = (abi.encodeCall(escrow.onSubmit, ()), _submitModel());
        } else if (kind == 2 || kind == 3) {
            (data, expected) = (abi.encodeCall(escrow.onDecision, (kind == 2)), _decideModel(kind == 2));
        } else if (kind == 4) {
            (data, expected) = (abi.encodeCall(escrow.onChallenge, ()), _challengeModel());
        } else if (kind == 5 || kind == 6) {
            (data, expected) = (abi.encodeCall(escrow.onVerdict, (kind == 5)), _verdictModel(kind == 5));
        } else if (kind == 7) {
            (data, expected) = (abi.encodeCall(escrow.onUndecided, ()), _undecidedModel());
        } else if (kind == 8) {
            (who, data, expected) = (stranger, abi.encodeCall(escrow.finalize, ()), _finalizeModel());
        } else if (kind == 9) {
            (who, data, expected) = (stranger, abi.encodeCall(escrow.expire, ()), _expireModel());
        } else if (kind == 10) {
            (who, data, expected) = (creator, abi.encodeCall(escrow.withdraw, ()), _withdrawModel());
        } else {
            (who, data, expected) = (funder, abi.encodeCall(escrow.refund, ()), _refundModel());
        }
        vm.prank(who);
        (bool ok, bytes memory answer) = address(escrow).call(data);
        string memory label = string.concat("function ", vmx.toString(kind));
        require(ok == (expected == 0), string.concat(label, ": one side failed"));
        if (!ok) require(keccak256(answer) == keccak256(abi.encodePacked(expected)), string.concat(label, ": error"));
        _compare();
    }

    function _compare() private view {
        assertEq(uint256(escrow.state()), uint256(m.state));
        if (m.state == S.Active) {
            assertEq(uint256(escrow.stage()), uint256(m.stage));
            if (m.stage == G.Held || m.stage == G.Challenged) assertTrue(escrow.approved() == m.approved);
            assertEq(escrow.workDeadline(), m.workDeadline);
        }
        assertEq(escrow.current(), m.current);
        // After completion only `current` is specified; attempt and strikes are for the open milestone.
        if (m.state != S.Completed) {
            assertEq(escrow.attempt(), m.attempt);
            assertEq(escrow.strikes(), m.strikes);
        }
        if (m.state == S.Active && m.stage != G.Working) {
            assertEq(escrow.stageSince(), m.stageSince);
            assertEq(escrow.challengedAt(), m.challengedAt);
        }
        assertEq(escrow.raised(), m.raised);
        assertEq(escrow.creatorCredit(), m.credit);
        assertEq(escrow.refundPool(), m.refundPool);
        for (uint256 i = 0; i < 3; ++i) {
            for (uint256 k = 1; k < 5; ++k) {
                assertEq(uint256(escrow.result(i, k)), uint256(results[i][k]));
            }
        }
        uint256 owed = m.credit + (m.state == S.Refundable ? m.refundPool : m.raised - m.released);
        assertEq(token.balanceOf(address(escrow)), owed);
    }

    /// @dev Mostly the next useful step for the place the project is in, so that runs get deep; one call in four is
    /// any function at all. The waits include every limit of the spec and one second more.
    function testFuzz_sameAsTheModel(uint256 seed) public {
        uint256[14] memory waits = [
            uint256(0),
            0,
            1,
            1 hours,
            1 days,
            3 days,
            3 days + 1,
            3 days + 1,
            5 days,
            7 days,
            7 days + 1,
            10 days,
            20 days,
            20 days + 1
        ];
        _step(0);
        _step(seed % 16 == 0 ? 9 : 0);
        for (uint256 i = 0; i < 45; ++i) {
            uint256 dice = uint256(keccak256(abi.encode(seed, i)));
            _skip(waits[dice % 14]);
            dice >>= 16;
            uint256 kind = (dice >> 8) % 12;
            if (dice % 4 != 0 && m.state == S.Active) {
                bool odd = (dice >> 32) % 2 == 1;
                if (m.stage == G.Working) kind = 1;
                else if (m.stage == G.InReview) kind = odd ? 2 : (dice >> 40) % 2 == 0 ? 3 : 7;
                else if (m.stage == G.Held) kind = odd ? 8 : 4;
                else kind = odd ? 5 : 6;
            }
            _step(kind);
        }
    }

    /// @dev Shows that the runs above are not shallow: these fixed seeds reach both ends of the state machine.
    function test_modelRunsReachBothEnds() public {
        bool completed;
        bool refundable;
        for (uint256 seed = 0; seed < 200 && !(completed && refundable); ++seed) {
            uint256 saved = vmx.snapshotState();
            this.testFuzz_sameAsTheModel(seed);
            bool done = m.state == S.Completed;
            bool failed = m.state == S.Refundable;
            assertTrue(vmx.revertToState(saved));
            // Local variables live in memory of this call, so the roll back above does not touch them.
            completed = completed || done;
            refundable = refundable || failed;
        }
        assertTrue(completed);
        assertTrue(refundable);
    }
}
