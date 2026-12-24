// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

// Numeric money-exit bound of v2 (docs/V2_SPEC.vi.md section 2.4) for every reviewer type and any terms the
// constructor accepts. The handler also ATTEMPTS terms above each cap: today they are rejected, and an escrow
// that gets through is kept, so the bound turns red when a cap is removed.
// EOA reviewer: the only path where all four caps are reachable (the Coordinator forces 48h/48h; its stack is
// covered by Integration.invariant.t.sol). Limits below are independent copies of the contract's constants.

import {TestBase} from "../TestBase.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {IERC20} from "../../src/interfaces/IERC20.sol";

interface ExitVm {
    function warp(uint256 newTimestamp) external;
    function prank(address sender) external;
    function snapshotState() external returns (uint256 snapshotId);
    function revertToStateAndDelete(uint256 snapshotId) external returns (bool success);
    function getBlockTimestamp() external view returns (uint256 timestamp);
}

contract ExitBoundHandler {
    ExitVm internal constant vm = ExitVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant MAX_ESCROWS = 4;
    uint256 internal constant UNIT = 10e6;

    struct Esc {
        MilestoneEscrow e;
        uint256 born;
        uint256 n;
    }

    struct Terms {
        uint256 fd;
        uint256 r;
        uint256 y;
        uint256 n;
        uint256[3] d;
    }

    error NoEffect();

    MockUSDC public immutable token;
    address public constant creator = address(0xC1);
    address public constant reviewer = address(0xB1);
    address[2] public contributors = [address(0xA1), address(0xA2)];
    Esc[] internal escs;
    /// @dev Attempts refused by the constructor: [funding, project, review, retry] cap, [4] = other terms.
    uint256[5] public rejected;
    uint256 public created;

    constructor(MockUSDC token_) {
        token = token_;
    }

    function count() external view returns (uint256) {
        return escs.length;
    }

    function at(uint256 i) external view returns (Esc memory) {
        return escs[i];
    }

    // ------------------------------------------------------------------ creation

    function create(uint256 seed) external {
        if (escs.length >= MAX_ESCROWS) revert NoEffect();
        seed = uint256(keccak256(abi.encode("create", seed)));
        uint256 kind = seed % 8; // 0-3 break one cap, 4 sits exactly on all of them, 5-7 random valid terms
        Terms memory t = _terms(seed >> 8, kind);
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](t.n);
        for (uint256 i; i < t.n; ++i) {
            m[i] = MilestoneEscrow.MilestoneInput(UNIT, uint64(t.d[i]), keccak256("criteria"));
        }
        try new MilestoneEscrow(
            IERC20(address(token)), creator, reviewer, UNIT * t.n, uint64(t.fd), uint64(t.r), uint64(t.y), m
        ) returns (
            MilestoneEscrow e
        ) {
            escs.push(Esc(e, block.timestamp, t.n));
            ++created;
        } catch {
            ++rejected[kind < 4 ? kind : 4];
        }
    }

    function _terms(uint256 s, uint256 kind) internal view returns (Terms memory t) {
        uint256 now_ = block.timestamp;
        uint256 over = [uint256(1), 1 + ((s >> 8) % 300 days), 1 << 62][s % 3];
        t.r = s >> 40 & 1 == 0 || kind <= 4 ? 30 days : 1 + ((s >> 48) % 30 days);
        t.y = s >> 41 & 1 == 0 || kind <= 4 ? 30 days : 1 + ((s >> 80) % 30 days);
        t.fd = now_ + (s >> 42 & 1 == 0 || kind == 4 ? 90 days : 1 + ((s >> 112) % 90 days));
        t.n = 1 + (s >> 44) % 3;
        if (kind == 0) t.fd = now_ + 90 days + (over > 300 days ? 300 days : over);
        if (kind == 2) (t.r, t.n) = (30 days + over, 1);
        if (kind == 3) (t.y, t.n) = (30 days + over, 1);
        t.d[0] = t.fd + 8 days + (s >> 144) % 20 days;
        for (uint256 i = 1; i < t.n; ++i) {
            t.d[i] = t.d[i - 1] + 2 * t.r + t.y + 1 days + (s >> (144 + 16 * i)) % 1 days;
        }
        // Last deadline at the project cap for every boundary kind, sometimes for random terms.
        uint256 cap = now_ + 730 days;
        if (kind == 1) t.d[t.n - 1] = cap + over;
        else if ((kind <= 4 || s >> 43 & 1 == 0) && t.d[t.n - 1] < cap) t.d[t.n - 1] = cap;
    }

    // ------------------------------------------------------------------ lifecycle

    function contribute(uint256 i, uint256 a, uint256 amount) external {
        MilestoneEscrow e = _pick(i);
        address actor = contributors[a % 2];
        amount = amount % 3 == 0 ? e.fundingGoal() : 1 + amount % e.fundingGoal();
        vm.prank(actor);
        token.approve(address(e), amount);
        _call(actor, e, abi.encodeCall(MilestoneEscrow.contribute, (amount)));
    }

    function fundAndActivate(uint256 i) external {
        MilestoneEscrow e = _pick(i);
        uint256 goal = e.fundingGoal();
        vm.prank(contributors[0]);
        token.approve(address(e), goal);
        vm.prank(contributors[0]);
        (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.contribute, (goal)));
        ok;
        _call(address(this), e, abi.encodeCall(MilestoneEscrow.activateProject, ()));
    }

    /// @dev A step the current state allows, if there is one now; the seed chooses among them.
    function step(uint256 i, uint256 seed) external {
        MilestoneEscrow e = _pick(i);
        MilestoneEscrow.ProjectState ps = e.projectState();
        uint256 id = e.currentMilestoneId();
        if (ps == MilestoneEscrow.ProjectState.Funding) {
            bool open = block.timestamp <= e.activationDeadline() && e.totalContributed() == e.fundingGoal();
            _call(
                address(this),
                e,
                open
                    ? abi.encodeCall(MilestoneEscrow.activateProject, ())
                    : abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ())
            );
        } else if (ps == MilestoneEscrow.ProjectState.Active) {
            MilestoneEscrow.Milestone memory m = e.getMilestone(id);
            if (m.state == MilestoneEscrow.MilestoneState.Approved) {
                _call(address(this), e, abi.encodeCall(MilestoneEscrow.finalizeMilestone, (id)));
            } else if (m.state == MilestoneEscrow.MilestoneState.Submitted) {
                if (block.timestamp > m.reviewDeadline) {
                    _call(address(this), e, abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (id)));
                } else if (seed % 3 == 0) {
                    _call(reviewer, e, abi.encodeCall(MilestoneEscrow.rejectMilestone, (id)));
                } else {
                    _call(reviewer, e, abi.encodeCall(MilestoneEscrow.approveMilestone, (id)));
                }
            } else {
                uint256 deadline =
                    m.state == MilestoneEscrow.MilestoneState.InProgress ? m.submissionDeadline : m.retryDeadline;
                if (block.timestamp > deadline) {
                    _call(address(this), e, abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (id)));
                } else {
                    _call(
                        creator, e, abi.encodeCall(MilestoneEscrow.submitEvidence, (id, keccak256("ev"), "ipfs://ev"))
                    );
                }
            }
        } else if (e.creatorWithdrawable() != 0) {
            _call(creator, e, abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()));
        } else {
            _call(contributors[seed % 2], e, abi.encodeCall(MilestoneEscrow.claimRefund, ()));
        }
    }

    /// @dev Permissionless pushes and payouts, whichever the state allows.
    function push(uint256 i, uint256 what) external {
        MilestoneEscrow e = _pick(i);
        uint256 id = e.currentMilestoneId();
        what %= 5;
        if (what == 0) _call(address(this), e, abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (id)));
        else if (what == 1) _call(address(this), e, abi.encodeCall(MilestoneEscrow.finalizeMilestone, (id)));
        else if (what == 2) _call(address(this), e, abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        else if (what == 3) _call(creator, e, abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()));
        else _call(contributors[i % 2], e, abi.encodeCall(MilestoneEscrow.claimRefund, ()));
    }

    /// @dev Forward only: a random step, or one deadline of one escrow (exactly, or one second later).
    function warp(uint256 i, uint256 seed) external {
        uint256 to = block.timestamp + 1 + (seed >> 8) % 10 days;
        if (escs.length != 0 && seed % 4 != 0) {
            MilestoneEscrow e = _pick(i);
            MilestoneEscrow.Milestone memory m = e.getMilestone(e.currentMilestoneId());
            uint256 target = [
                    uint256(e.fundingDeadline()),
                    e.activationDeadline(),
                    m.submissionDeadline,
                    m.reviewDeadline,
                    m.retryDeadline
                ][(seed >> 8) % 5] + (seed >> 16) % 2;
            if (target > block.timestamp && target < block.timestamp + 800 days) to = target;
        }
        vm.warp(to);
    }

    function _pick(uint256 i) internal view returns (MilestoneEscrow) {
        if (escs.length == 0) revert NoEffect();
        return escs[i % escs.length].e;
    }

    function _call(address from, MilestoneEscrow e, bytes memory data) internal {
        vm.prank(from);
        (bool ok,) = address(e).call(data);
        if (!ok) revert NoEffect();
    }
}

contract ExitBoundInvariantTest is TestBase {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    ExitVm internal constant hevm = ExitVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant FUNDING_CAP = 90 days; // MAX_FUNDING_DURATION
    uint256 internal constant WINDOW = 7 days; // ACTIVATION_WINDOW
    uint256 internal constant PROJECT_CAP = 730 days; // MAX_PROJECT_DURATION
    uint256 internal constant REVIEW_CYCLE = 90 days; // 2 * MAX_REVIEW_PERIOD + MAX_RETRY_PERIOD
    address internal constant CREATOR = address(0xC1);
    address internal constant REVIEWER = address(0xB1);
    address internal constant ANYONE = address(0xE2E2);

    MockUSDC internal token;
    ExitBoundHandler internal handler;

    function setUp() public {
        vm.warp(1_800_000_000);
        token = new MockUSDC(10_000_000e6);
        handler = new ExitBoundHandler(token);
        token.transfer(address(0xA1), 1_000_000e6);
        token.transfer(address(0xA2), 1_000_000e6);
        handler.create(0);
    }

    function targetContracts() external view returns (address[] memory t) {
        t = new address[](1);
        t[0] = address(handler);
    }

    function targetSelectors() external view returns (FuzzSelector[] memory v) {
        bytes4[] memory s = new bytes4[](7);
        s[0] = ExitBoundHandler.create.selector;
        s[1] = ExitBoundHandler.contribute.selector;
        s[2] = ExitBoundHandler.fundAndActivate.selector;
        s[3] = ExitBoundHandler.step.selector;
        s[4] = ExitBoundHandler.step.selector;
        s[5] = ExitBoundHandler.push.selector;
        s[6] = ExitBoundHandler.warp.selector;
        v = new FuzzSelector[](1);
        v[0] = FuzzSelector(address(handler), s);
    }

    /// I1 with a number: money in an escrow still in Funding can leave by max(t, T0 + 90 days) + 1 second while
    /// underfunded, and by max(t, T0 + 97 days) + 1 second when fully funded.
    function invariant_I1_FundingExitBound() public {
        for (uint256 i; i < handler.count(); ++i) {
            ExitBoundHandler.Esc memory x = handler.at(i);
            if (x.e.projectState() != MilestoneEscrow.ProjectState.Funding) continue;
            uint256 snap = hevm.snapshotState();
            uint256 latest = x.born + FUNDING_CAP + (x.e.totalContributed() == x.e.fundingGoal() ? WINDOW : 0);
            hevm.warp(_max(hevm.getBlockTimestamp(), latest) + 1);
            _payOut(x, "I1: funding money still locked at the numeric bound");
            _restore(snap);
        }
    }

    /// NoStuck with a number, creator and reviewer silent from now on: only permissionless calls are used.
    function invariant_ExitBound_Passive() public {
        _checkAll(false);
    }

    /// Same bound when creator and reviewer use every second they have to postpone the end.
    function invariant_ExitBound_Slowest() public {
        _checkAll(true);
    }

    /// The generator is not vacuous: over 100 seeds every over-cap attempt happens and is refused, and terms at
    /// or below the caps (kind 4 sits exactly on all of them) are always accepted.
    function test_CreationKindsCovered() public {
        uint256[4] memory refused;
        uint256 accepted;
        for (uint256 s = 1; s <= 100; ++s) {
            uint256 snap = hevm.snapshotState();
            uint256 before = handler.count();
            handler.create(s);
            accepted += handler.count() - before;
            require(handler.rejected(4) == 0, "terms within the caps refused");
            for (uint256 k; k < 4; ++k) {
                refused[k] += handler.rejected(k);
            }
            _restore(snap);
        }
        require(refused[0] >= 5 && refused[1] >= 5 && refused[2] >= 5 && refused[3] >= 5, "over-cap kinds missing");
        require(accepted >= 30, "too few valid escrows");
    }

    // ------------------------------------------------------------------ drain

    function _checkAll(bool slow) internal {
        for (uint256 i; i < handler.count(); ++i) {
            ExitBoundHandler.Esc memory x = handler.at(i);
            uint256 snap = hevm.snapshotState();
            uint256 limit = _max(hevm.getBlockTimestamp(), x.born + PROJECT_CAP) + REVIEW_CYCLE + 2;
            for (uint256 step; step < 40 && !_terminal(x.e); ++step) {
                _advance(x, slow);
            }
            require(_terminal(x.e), "EXIT: no terminal state");
            require(hevm.getBlockTimestamp() <= limit, "EXIT: later than the bound");
            _payOut(x, "EXIT: money left");
            _restore(snap);
        }
    }

    /// One transition, in the first permitted second for permissionless calls and, on the slow path, in the
    /// last permitted second for the creator and the reviewer.
    function _advance(ExitBoundHandler.Esc memory x, bool slow) internal {
        MilestoneEscrow e = x.e;
        uint256 t = hevm.getBlockTimestamp();
        if (e.projectState() == MilestoneEscrow.ProjectState.Funding) {
            uint256 left = e.fundingGoal() - e.totalContributed();
            if (slow && left != 0 && t <= e.fundingDeadline()) {
                hevm.warp(e.fundingDeadline());
                hevm.prank(address(0xA1));
                token.approve(address(e), left);
                _must(address(0xA1), e, abi.encodeCall(MilestoneEscrow.contribute, (left)));
            } else if (slow && left == 0 && t <= e.activationDeadline()) {
                hevm.warp(e.activationDeadline());
                _must(ANYONE, e, abi.encodeCall(MilestoneEscrow.activateProject, ()));
            } else {
                _after(left == 0 ? e.activationDeadline() : e.fundingDeadline());
                _must(ANYONE, e, abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            }
            return;
        }
        uint256 id = e.currentMilestoneId();
        MilestoneEscrow.Milestone memory m = e.getMilestone(id);
        if (m.state == MilestoneEscrow.MilestoneState.Approved) {
            _must(ANYONE, e, abi.encodeCall(MilestoneEscrow.finalizeMilestone, (id)));
        } else if (m.state == MilestoneEscrow.MilestoneState.Submitted) {
            // Last chance of an earlier milestone: approve, so that the later deadlines are reached.
            if (slow && m.rejectionCount == 1 && id + 1 < x.n && t <= m.reviewDeadline) {
                hevm.warp(m.reviewDeadline);
                _must(REVIEWER, e, abi.encodeCall(MilestoneEscrow.approveMilestone, (id)));
            } else {
                _after(m.reviewDeadline);
                _must(ANYONE, e, abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (id)));
            }
        } else {
            uint256 deadline =
                m.state == MilestoneEscrow.MilestoneState.InProgress ? m.submissionDeadline : m.retryDeadline;
            if (slow && t <= deadline) {
                hevm.warp(deadline);
                _must(
                    CREATOR, e, abi.encodeCall(MilestoneEscrow.submitEvidence, (id, keccak256("slow"), "ipfs://slow"))
                );
            } else {
                _after(deadline);
                _must(ANYONE, e, abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (id)));
            }
        }
    }

    function _payOut(ExitBoundHandler.Esc memory x, string memory reason) internal {
        MilestoneEscrow e = x.e;
        if (e.projectState() == MilestoneEscrow.ProjectState.Funding) {
            hevm.prank(ANYONE);
            (bool ok,) = address(e).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            require(ok, reason);
        }
        if (e.creatorWithdrawable() != 0) _must(CREATOR, e, abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()));
        for (uint256 k; k < 2; ++k) {
            address a = handler.contributors(k);
            if (
                e.projectState() == MilestoneEscrow.ProjectState.Refundable && e.contributions(a) != 0
                    && !e.refundClaimed(a)
            ) _must(a, e, abi.encodeCall(MilestoneEscrow.claimRefund, ()));
        }
        require(token.balanceOf(address(e)) == 0, reason);
    }

    function _terminal(MilestoneEscrow e) internal view returns (bool) {
        MilestoneEscrow.ProjectState s = e.projectState();
        return s == MilestoneEscrow.ProjectState.Completed || s == MilestoneEscrow.ProjectState.Refundable;
    }

    function _after(uint256 deadline) internal {
        if (hevm.getBlockTimestamp() <= deadline) hevm.warp(deadline + 1);
    }

    function _restore(uint256 snap) internal {
        require(hevm.revertToStateAndDelete(snap), "snapshot");
    }

    function _max(uint256 a, uint256 b) internal pure returns (uint256) {
        return a > b ? a : b;
    }

    function _must(address from, MilestoneEscrow e, bytes memory data) internal {
        hevm.prank(from);
        (bool ok,) = address(e).call(data);
        require(ok, "EXIT: a permitted call failed");
    }
}
