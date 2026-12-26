// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AppealCourt} from "../../../src/v3/AppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";

interface HalmosVm {
    function warp(uint256 time) external;
    function prank(address who) external;
    function assume(bool condition) external pure;
    function deal(address who, uint256 value) external;
}

/// @dev Only the money rules of spec 5.1, plus a draw that found the seats 1, 2 and 3 in the second it was asked.
contract StubPool {
    uint256 public funds;
    uint256 public moneyIn;
    uint256 public burned;
    uint256 public released;
    uint256 public drawCount;
    uint64 public drawnAt;
    mapping(address wallet => uint256) public credit;
    mapping(uint256 seat => uint256) public reserve;

    function setReserve(uint256 seat, uint256 value) external {
        reserve[seat] = value;
    }

    function _in(uint256 amount) private {
        funds += amount;
        moneyIn += amount;
    }

    function collect(address, uint256 amount) external {
        _in(amount);
    }

    function pay(address to, uint256 amount) external {
        funds -= amount;
        credit[to] += amount;
    }

    function burn(uint256 amount) external {
        funds -= amount;
        burned += amount;
    }

    function slashJuror(uint256 seat, uint96 amount) external returns (uint96 taken) {
        taken = amount < reserve[seat] ? amount : uint96(reserve[seat]);
        reserve[seat] -= taken;
        _in(taken);
    }

    function slashReview(uint256, uint96 amount, address) external {
        _in(amount);
    }

    function release(uint256) external {
        ++released;
    }

    function requestDraw(uint256, uint8, address) external payable returns (uint256) {
        drawnAt = uint64(block.timestamp);
        return drawCount++;
    }

    function drawResult(uint256) external view returns (IReviewerPool.Status, uint64, uint32[] memory seats) {
        seats = new uint32[](3);
        (seats[0], seats[1], seats[2]) = (1, 2, 3);
        return (IReviewerPool.Status.Found, drawnAt, seats);
    }

    function seatOwner(uint256 seat) external pure returns (address) {
        return address(uint160(0xA0000 + seat));
    }
}

/// @dev Coordinator, registry and escrow in one. An overturned verdict sends the 200 of the reviewer to the court.
contract StubProject {
    StubPool private immutable POOL_;
    uint64 public immutable stageSince = uint64(block.timestamp);
    bool public approved;
    uint256 public verdicts;
    uint8 public lastVerdict;

    constructor(StubPool pool) {
        POOL_ = pool;
    }

    function setApproved(bool value) external {
        approved = value;
    }

    function REGISTRY() external view returns (address) {
        return address(this);
    }

    function escrowOf(bytes32) external view returns (address) {
        return address(this);
    }

    function onChallenge(bytes32, uint256, address) external pure returns (uint256) {
        return 1;
    }

    function reviewerOf(bytes32, uint256, uint256) external pure returns (address) {
        return address(0xBEEF);
    }

    function CHALLENGE_WINDOW() external pure returns (uint64) {
        return 3 days;
    }

    function attempt() external pure returns (uint8) {
        return 1;
    }

    function state() external pure returns (IMilestoneEscrow.ProjectState) {
        return IMilestoneEscrow.ProjectState.Active;
    }

    function stage() external pure returns (IMilestoneEscrow.Stage) {
        return IMilestoneEscrow.Stage.Held;
    }

    function onVerdict(bytes32, uint256, uint256, IReviewCoordinator.Verdict verdict) external {
        ++verdicts;
        lastVerdict = uint8(verdict);
        if (verdict == IReviewCoordinator.Verdict.Overturned) POOL_.slashReview(9, 200e6, msg.sender);
    }
}

/// @notice Spec 2.5: whatever the votes, the silent jurors and the reserves are, the money that reaches the court for
/// a case leaves it as credits and burns, to the last unit.
/// @dev Run as in EscrowPublicDays.halmos.t.sol, with --contract CourtSettlementHalmos.
/// Each check_*AppealBalances takes 9 to 14 minutes; give the check_mustFail_* ones --early-exit.
/// AppealCourt is the real one. Pool, coordinator, registry and escrow are the small stubs above, so this proof says
/// nothing about how the real pool and coordinator move the money; the stateful suite covers that with I2 and I3.
contract CourtSettlementHalmos {
    HalmosVm internal constant vm = HalmosVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant START = 1_800_000_000;
    address internal constant CHALLENGER = address(0xC4A11);
    address internal constant REVIEWER = address(0xBEEF);

    StubPool internal pool;
    StubProject internal project;
    AppealCourt internal court;

    function setUp() public {
        vm.warp(START);
        pool = new StubPool();
        project = new StubProject(pool);
        court = new AppealCourt(IReviewerPool(address(pool)), IReviewCoordinator(address(project)));
        vm.deal(address(this), 1 ether);
    }

    /// @dev Turns a symbolic vote into one of three constants, so that every path has concrete votes.
    function _vote(uint8 raw) private pure returns (uint8) {
        if (raw == 0) return 0;
        if (raw == 1) return 1;
        vm.assume(raw == 2);
        return 2;
    }

    function _juror(uint256 i) private pure returns (address) {
        return address(uint160(0xA0001 + i));
    }

    /// @dev One whole case with the real court. Vote 0 is a juror who seals nothing; `hidden` jurors seal and do not
    /// open. Both count as silent (spec 2.5).
    function _case(bool approved, uint8[3] memory raw, bool[3] memory hidden, uint256[3] memory reserves)
        internal
        returns (uint256 up, uint256 over, uint256 cut)
    {
        project.setApproved(approved);
        for (uint256 i = 0; i < 3; ++i) {
            vm.assume(reserves[i] <= 40e6);
            pool.setReserve(i + 1, reserves[i]);
        }
        vm.prank(CHALLENGER);
        uint256 id = court.challenge(bytes32(uint256(1)), 0, bytes32(uint256(1)), "u");
        court.requestPanel{value: 1}(id);
        uint8[3] memory votes;
        for (uint256 i = 0; i < 3; ++i) {
            votes[i] = _vote(raw[i]);
            if (votes[i] == 0) continue;
            bytes32 sealedVote = court.voteHash(id, _juror(i), votes[i], bytes32(i));
            vm.prank(_juror(i));
            court.commit(id, sealedVote);
        }
        vm.warp(START + 3 days + 1);
        for (uint256 i = 0; i < 3; ++i) {
            if (votes[i] == 0 || hidden[i]) {
                votes[i] = 0;
                continue;
            }
            vm.prank(_juror(i));
            court.reveal(id, votes[i], bytes32(i));
            if (votes[i] == 1) ++up;
            else ++over;
        }
        vm.warp(START + 4 days + 1);
        court.settle(id);
        for (uint256 i = 0; i < 3; ++i) {
            uint256 fine = votes[i] == 0 ? 40e6 : 0;
            if (up >= 2 && votes[i] == 2) fine = 20e6;
            if (over >= 2 && votes[i] == 1) fine = 20e6;
            cut += fine < reserves[i] ? fine : reserves[i];
        }
    }

    function _out() internal view returns (uint256 total) {
        // This contract is the one that paid for the panel.
        total = pool.burned() + pool.credit(CHALLENGER) + pool.credit(REVIEWER) + pool.credit(address(this));
        for (uint256 i = 0; i < 3; ++i) {
            total += pool.credit(_juror(i));
        }
    }

    function _balanced(uint256 up, uint256 over, uint256 cut) internal view {
        assert(pool.moneyIn() == 75e6 + cut + (over >= 2 ? 200e6 : 0));
        assert(_out() == pool.moneyIn());
        assert(pool.funds() == 0);
        assert(pool.credit(address(this)) == (over >= 2 ? 40e6 : 0));
        if (over >= 2) assert(pool.credit(CHALLENGER) == 75e6);
        assert(project.verdicts() == 1);
        assert(project.lastVerdict() == (up >= 2 ? 1 : over >= 2 ? 2 : 0));
        assert(pool.released() == 3);
    }

    function check_approvalAppealBalances(uint8[3] memory votes, bool[3] memory hidden, uint256[3] memory reserves)
        public
    {
        (uint256 up, uint256 over, uint256 cut) = _case(true, votes, hidden, reserves);
        _balanced(up, over, cut);
    }

    function check_rejectionAppealBalances(uint8[3] memory votes, bool[3] memory hidden, uint256[3] memory reserves)
        public
    {
        (uint256 up, uint256 over, uint256 cut) = _case(false, votes, hidden, reserves);
        _balanced(up, over, cut);
    }

    // Wrong on purpose: Halmos must answer FAIL with a counterexample.

    /// @dev Wrong: "the burn is always what was cut". It ignores the 160 - 15 x O of an overturned decision.
    function check_mustFail_burnIsTheCut(uint8[3] memory votes, bool[3] memory hidden, uint256[3] memory reserves)
        public
    {
        (,, uint256 cut) = _case(true, votes, hidden, reserves);
        assert(pool.burned() == cut);
    }

    /// @dev Wrong: "a juror who opened a vote on the winning side or in a tie always gets 15". With small reserves an
    /// undecided case pays less, so this only fails when the symbolic reserves really reach the court.
    function check_mustFail_tieAlwaysPays15(uint8[3] memory votes, bool[3] memory hidden, uint256[3] memory reserves)
        public
    {
        (uint256 up, uint256 over,) = _case(true, votes, hidden, reserves);
        vm.assume(up == 1 && over == 1);
        assert(pool.credit(_juror(0)) + pool.credit(_juror(1)) + pool.credit(_juror(2)) == 30e6);
    }
}
