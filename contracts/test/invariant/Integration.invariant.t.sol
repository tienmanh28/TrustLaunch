// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "../TestBase.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../../src/ReviewerStaking.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";

/// @dev Cheatcodes this suite needs beyond TestBase.Vm (snapshots for the liveness and window probes).
interface IntegrationVm {
    function warp(uint256 newTimestamp) external;
    function prank(address sender) external;
    function snapshotState() external returns (uint256 snapshotId);
    function revertToStateAndDelete(uint256 snapshotId) external returns (bool success);
    function getBlockTimestamp() external view returns (uint256 timestamp);
}

/// @notice Drives the REAL ProjectRegistry, ReviewCoordinator and ReviewerStaking (no mocks besides MockUSDC).
/// Ghost ledgers are measured from token balance deltas of the recipients, independently of the
/// contracts' own accounting, and compared against that accounting by the invariant test.
contract IntegrationHandler {
    IntegrationVm internal constant vm = IntegrationVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    /// @dev forge console address (no forge-std in this repo); low-level call, it has no code.
    address internal constant CONSOLE = 0x000000000000000000636F6e736F6c652e6c6f67;

    uint256 internal constant MAX_PROJECTS = 4;
    uint256 internal constant MAX_MILESTONES = 3;
    uint64 internal constant R = 48 hours; // Coordinator REVIEW_PERIOD
    uint64 internal constant Y = 48 hours; // Coordinator RETRY_PERIOD
    uint256 internal constant BOND = 100e6;
    uint256 internal constant REWARD = 10e6;
    uint256 internal constant SLASH = 10e6;

    struct Proj {
        bytes32 id;
        MilestoneEscrow e;
        address creator;
        uint64 fd;
        uint64 ad;
        uint256 goal;
        uint256 n;
        uint256[3] alloc;
        uint64[3] dl;
    }

    struct MilestoneView {
        MilestoneEscrow.MilestoneState state;
        uint8 rc;
        uint64 rd;
    }

    MockUSDC public immutable token;
    ProjectRegistry public immutable registry;
    ReviewCoordinator public immutable coordinator;
    ReviewerStaking public immutable staking;
    address[] internal creators;
    address[] internal contributors;
    address[] internal reviewers;
    address internal immutable stranger;

    Proj[] internal projs;

    // ---- ghost ledgers (token deltas observed at the recipient) ----
    mapping(uint256 => uint256) public gEscrowIn;
    mapping(uint256 => uint256) public gEscrowOut;
    mapping(uint256 => uint256) public gContributed;
    mapping(uint256 => uint256) public gReleased;
    mapping(uint256 => mapping(address => uint256)) public gContrib;
    mapping(uint256 => mapping(address => uint256)) public gRefundRecv;
    mapping(uint256 => uint256) public gBudget;
    uint256 public gCoordIn;
    uint256 public gCoordOut;
    mapping(address => uint256) public gRewardEarned;
    mapping(address => uint256) public gRewardRecv;
    uint256 public gStakingIn;
    uint256 public gStakingOut;
    mapping(address => uint256) public gStakeIn;
    mapping(address => uint256) public gStakeOut;
    mapping(address => uint256) public gSlashed;
    mapping(address => uint256) public gSlashEarned;
    mapping(address => uint256) public gSlashRecv;
    mapping(address => uint256) public gLocked;
    mapping(uint256 => mapping(uint256 => bool)) public gTimelyFirstRejection;

    // ---- violation flags set by handlers (checked by invariants) ----
    bool public vActivateAfterDeadline;
    bool public vActivateUnfunded;
    bool public vFundedRefundInsideWindow;
    bool public vRefundBeforeFundingDeadline;
    bool public vUnenrolledContribution;
    bool public vOverfunded;
    bool public vBadTermsAccepted;
    bool public vLockWithoutAccept;
    bool public vAcceptLockMismatch;
    bool public vWrongAcceptor;
    bool public vBudgetMismatch;
    bool public vPayoutMismatch;

    /// @dev Raised when an action had no effect, so forge's metrics table reports Calls - Reverts = effective calls.
    /// Never raised after a violation flag was set (that would roll the flag back).
    error NoEffect();

    // ---- coverage counters (successful calls) ----
    mapping(bytes32 => uint256) public ok;
    bytes32[] internal okKeys;

    constructor(
        MockUSDC token_,
        ProjectRegistry registry_,
        ReviewCoordinator coordinator_,
        address[] memory creators_,
        address[] memory contributors_,
        address[] memory reviewers_,
        address stranger_
    ) {
        token = token_;
        registry = registry_;
        coordinator = coordinator_;
        staking = coordinator_.staking();
        creators = creators_;
        contributors = contributors_;
        reviewers = reviewers_;
        stranger = stranger_;
        bytes32[29] memory keys = [
            bytes32("create"),
            "badTermsRejected",
            "enroll",
            "contribute",
            "activate",
            "fundingRefund",
            "fundedRefund",
            "submit",
            "retrySubmit",
            "propose",
            "accept",
            "approve",
            "reject",
            "settleTimeout",
            "escrowTimeout",
            "expireOrCancel",
            "finalize",
            "completed",
            "claimRefund",
            "withdrawCreator",
            "claimRewards",
            "closeBudget",
            "claimProjectRefund",
            "stake",
            "requestWithdraw",
            "withdrawStake",
            "claimSlash",
            "warp",
            "advance"
        ];
        for (uint256 k; k < keys.length; ++k) {
            okKeys.push(keys[k]);
        }
    }

    // ============================== actions ==============================

    function createProject(uint256 seed) public {
        if (projs.length >= MAX_PROJECTS) revert NoEffect();
        Proj memory p;
        p.creator = creators[seed % creators.length];
        p.n = 1 + ((seed >> 8) % MAX_MILESTONES);
        p.fd = uint64(block.timestamp + 1 hours + ((seed >> 16) % 3 days));
        p.ad = p.fd + 7 days;
        uint64 previous = p.ad;
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](p.n);
        for (uint256 i; i < p.n; ++i) {
            p.alloc[i] = (1 + ((seed >> (32 + 8 * i)) % 60)) * 1e6;
            uint64 gap = uint64((seed >> (64 + 16 * i)) % 4 days);
            // Milestone 0 strictly after activationDeadline; later ones at least 2R + Y + 1 apart.
            p.dl[i] = i == 0 ? previous + 1 + gap : previous + 2 * R + Y + 1 + gap;
            previous = p.dl[i];
            p.goal += p.alloc[i];
            inputs[i] = MilestoneEscrow.MilestoneInput(p.alloc[i], p.dl[i], keccak256(abi.encode("criteria", i)));
        }
        bytes memory slug = abi.encodePacked("proj-", bytes1(uint8(0x30 + projs.length)));

        // Terms the Coordinator would refuse must be refused at creation (G2-H1 case B).
        if ((seed >> 120) % 5 == 0) {
            vm.prank(p.creator);
            (bool badOk,) = address(registry)
                .call(abi.encodeCall(ProjectRegistry.createProject, (_input("bad-terms", p, inputs, R - 1, Y))));
            if (badOk) vBadTermsAccepted = true;
            else _count("badTermsRejected");
        }

        vm.prank(p.creator);
        (bool success, bytes memory ret) = address(registry)
            .call(abi.encodeCall(ProjectRegistry.createProject, (_input(string(slug), p, inputs, R, Y))));
        if (!success) {
            if (vBadTermsAccepted) return; // keep the violation flag
            revert NoEffect();
        }
        address escrow;
        (p.id, escrow) = abi.decode(ret, (bytes32, address));
        p.e = MilestoneEscrow(escrow);
        projs.push(p);
        _count("create");
    }

    function enroll(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 before = token.balanceOf(address(coordinator));
        if (!_as(p.creator, address(coordinator), abi.encodeCall(ReviewCoordinator.registerProject, (p.id)))) {
            revert NoEffect();
        }
        uint256 delta = token.balanceOf(address(coordinator)) - before;
        if (delta != 2 * p.n * REWARD) vBudgetMismatch = true;
        gBudget[i] = delta;
        gCoordIn += delta;
        _count("enroll");
    }

    function contribute(uint256 pSeed, uint256 aSeed, uint256 amountSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        address actor = contributors[aSeed % contributors.length];
        uint256 remaining = p.goal - gContributed[i];
        uint256 amount;
        if (remaining == 0) amount = 1 + (amountSeed % 5e6); // over-funding attempt
        else amount = amountSeed % 3 == 0 ? remaining : 1 + (amountSeed % remaining);
        bool enrolledBefore = coordinator.isEnrolledEscrow(address(p.e));
        vm.prank(actor);
        token.approve(address(p.e), amount);
        uint256 before = token.balanceOf(address(p.e));
        if (!_as(actor, address(p.e), abi.encodeCall(MilestoneEscrow.contribute, (amount)))) {
            revert NoEffect();
        }
        uint256 delta = token.balanceOf(address(p.e)) - before;
        if (!enrolledBefore) vUnenrolledContribution = true;
        if (gContributed[i] + delta > p.goal) vOverfunded = true;
        gEscrowIn[i] += delta;
        gContributed[i] += delta;
        gContrib[i][actor] += delta;
        _count("contribute");
    }

    function activate(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.activateProject, ()))) revert NoEffect();
        if (block.timestamp > p.ad) vActivateAfterDeadline = true;
        if (gContributed[i] != p.goal) vActivateUnfunded = true;
        _count("activate");
    }

    function triggerFundingRefund(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()))) revert NoEffect();
        if (block.timestamp <= p.fd) vRefundBeforeFundingDeadline = true;
        if (gContributed[i] == p.goal) {
            if (block.timestamp <= p.ad) vFundedRefundInsideWindow = true;
            _count("fundedRefund");
        } else {
            _count("fundingRefund");
        }
    }

    /// @dev First submission and retry share this action; the escrow decides which applies.
    function submit(uint256 pSeed, uint256 seed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 mid = p.e.currentMilestoneId();
        bool retry = p.e.getMilestone(mid).state == MilestoneEscrow.MilestoneState.Rejected;
        if (!_as(
                p.creator,
                address(p.e),
                abi.encodeCall(MilestoneEscrow.submitEvidence, (mid, keccak256(abi.encode(seed, mid)), "ipfs://ev"))
            )) revert NoEffect();
        _count(retry ? bytes32("retrySubmit") : bytes32("submit"));
    }

    function propose(uint256 pSeed, uint256 rSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        address r = reviewers[rSeed % reviewers.length];
        uint256 mid = p.e.currentMilestoneId();
        uint256[] memory lockedBefore = _lockedSnapshot();
        if (!_as(p.creator, address(coordinator), abi.encodeCall(ReviewCoordinator.proposeReview, (p.id, mid, r)))) {
            revert NoEffect();
        }
        // An invitation must never touch any reviewer's stake.
        uint256[] memory lockedAfter = _lockedSnapshot();
        for (uint256 k; k < reviewers.length; ++k) {
            if (lockedAfter[k] != lockedBefore[k]) vLockWithoutAccept = true;
        }
        _count("propose");
    }

    function accept(uint256 pSeed, uint256 wrongSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        ReviewCoordinator.Proposal memory pr = coordinator.getProposal(projs[i].id);
        if (!pr.open) revert NoEffect();
        if (wrongSeed % 4 == 0) {
            address wrong = reviewers[wrongSeed % reviewers.length];
            if (wrong != pr.proposedReviewer) {
                if (_as(wrong, address(coordinator), abi.encodeCall(ReviewCoordinator.acceptReview, (pr.id)))) {
                    vWrongAcceptor = true;
                }
            }
        }
        address r = pr.proposedReviewer;
        uint256 before = staking.lockedStake(r);
        if (!_as(r, address(coordinator), abi.encodeCall(ReviewCoordinator.acceptReview, (pr.id)))) {
            if (vWrongAcceptor) return; // keep the violation flag
            revert NoEffect();
        }
        if (staking.lockedStake(r) != before + BOND) vAcceptLockMismatch = true;
        gLocked[r] += BOND;
        _count("accept");
    }

    function decide(uint256 pSeed, bool approved) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        bytes32 reviewId = coordinator.getProject(p.id).openReview;
        if (reviewId == 0) revert NoEffect();
        address r = coordinator.getReview(reviewId).assignedReviewer;
        uint256 mid = p.e.currentMilestoneId();
        MilestoneView memory before = _milestone(p.e, mid);
        if (!_as(
                r,
                address(coordinator),
                abi.encodeCall(ReviewCoordinator.recordDecision, (reviewId, approved, keccak256("rationale")))
            )) revert NoEffect();
        gLocked[r] -= BOND;
        gRewardEarned[r] += REWARD;
        _trackFirstRejection(i, mid, before);
        _count(approved ? bytes32("approve") : bytes32("reject"));
    }

    function settleTimeout(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        bytes32 reviewId = coordinator.getProject(p.id).openReview;
        if (reviewId == 0) revert NoEffect();
        address r = coordinator.getReview(reviewId).assignedReviewer;
        uint256 mid = p.e.currentMilestoneId();
        MilestoneView memory before = _milestone(p.e, mid);
        if (!_as(stranger, address(coordinator), abi.encodeCall(ReviewCoordinator.settleTimeout, (reviewId)))) {
            revert NoEffect();
        }
        gLocked[r] -= BOND;
        gSlashed[r] += SLASH;
        gSlashEarned[p.creator] += SLASH;
        _trackFirstRejection(i, mid, before);
        _count("settleTimeout");
    }

    /// @dev Direct, permissionless escrow timeout (bypasses the Coordinator; the review becomes stale).
    function escrowTimeout(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 mid = p.e.currentMilestoneId();
        MilestoneView memory before = _milestone(p.e, mid);
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (mid)))) {
            revert NoEffect();
        }
        _trackFirstRejection(i, mid, before);
        _count("escrowTimeout");
    }

    function expireOrCancel(uint256 pSeed, bool cancel) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        ReviewCoordinator.Proposal memory pr = coordinator.getProposal(p.id);
        if (!pr.open) revert NoEffect();
        bool done = cancel
            ? _as(p.creator, address(coordinator), abi.encodeCall(ReviewCoordinator.cancelProposal, (pr.id)))
            : _as(stranger, address(coordinator), abi.encodeCall(ReviewCoordinator.expireProposal, (pr.id)));
        if (!done) revert NoEffect();
        _count("expireOrCancel");
    }

    function finalize(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 mid = p.e.currentMilestoneId();
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.finalizeMilestone, (mid)))) revert NoEffect();
        gReleased[i] += p.alloc[mid];
        _count("finalize");
        if (p.e.projectState() == MilestoneEscrow.ProjectState.Completed) _count("completed");
    }

    function claimRefund(uint256 pSeed, uint256 aSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        address actor = contributors[aSeed % contributors.length];
        uint256 before = token.balanceOf(actor);
        uint256 custody = token.balanceOf(address(p.e));
        if (!_as(actor, address(p.e), abi.encodeCall(MilestoneEscrow.claimRefund, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(actor) - before;
        if (custody - token.balanceOf(address(p.e)) != delta) vPayoutMismatch = true;
        gEscrowOut[i] += delta;
        gRefundRecv[i][actor] += delta;
        _count("claimRefund");
    }

    function withdrawCreator(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 before = token.balanceOf(p.creator);
        uint256 custody = token.balanceOf(address(p.e));
        if (!_as(p.creator, address(p.e), abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()))) {
            revert NoEffect();
        }
        uint256 delta = token.balanceOf(p.creator) - before;
        if (custody - token.balanceOf(address(p.e)) != delta) vPayoutMismatch = true;
        gEscrowOut[i] += delta;
        _count("withdrawCreator");
    }

    function claimRewards(uint256 rSeed) external {
        address r = reviewers[rSeed % reviewers.length];
        uint256 before = token.balanceOf(r);
        if (!_as(r, address(coordinator), abi.encodeCall(ReviewCoordinator.claimRewards, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(r) - before;
        gCoordOut += delta;
        gRewardRecv[r] += delta;
        _count("claimRewards");
    }

    function closeBudget(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        if (!_as(stranger, address(coordinator), abi.encodeCall(ReviewCoordinator.closeProjectBudget, (projs[i].id)))) {
            revert NoEffect();
        }
        _count("closeBudget");
    }

    function claimProjectRefund(uint256 pSeed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        uint256 before = token.balanceOf(p.creator);
        if (!_as(p.creator, address(coordinator), abi.encodeCall(ReviewCoordinator.claimProjectRefund, (p.id)))) {
            revert NoEffect();
        }
        gCoordOut += token.balanceOf(p.creator) - before;
        _count("claimProjectRefund");
    }

    function stake(uint256 rSeed, uint256 amountSeed) public {
        address r = reviewers[rSeed % reviewers.length];
        uint256 amount = 1 + (amountSeed % 300e6);
        uint256 before = token.balanceOf(address(staking));
        if (!_as(r, address(staking), abi.encodeCall(ReviewerStaking.stake, (amount)))) revert NoEffect();
        uint256 delta = token.balanceOf(address(staking)) - before;
        gStakingIn += delta;
        gStakeIn[r] += delta;
        _count("stake");
    }

    function requestWithdraw(uint256 rSeed, uint256 amountSeed) external {
        address r = reviewers[rSeed % reviewers.length];
        uint256 amount = 1 + (amountSeed % 300e6);
        if (!_as(r, address(staking), abi.encodeCall(ReviewerStaking.requestWithdraw, (amount)))) revert NoEffect();
        _count("requestWithdraw");
    }

    function withdrawStake(uint256 rSeed) external {
        address r = reviewers[rSeed % reviewers.length];
        uint256 before = token.balanceOf(r);
        if (!_as(r, address(staking), abi.encodeCall(ReviewerStaking.withdraw, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(r) - before;
        gStakingOut += delta;
        gStakeOut[r] += delta;
        _count("withdrawStake");
    }

    function claimSlash(uint256 cSeed) external {
        address c = creators[cSeed % creators.length];
        uint256 before = token.balanceOf(c);
        if (!_as(c, address(staking), abi.encodeCall(ReviewerStaking.claimSlashCredit, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(c) - before;
        gStakingOut += delta;
        gSlashRecv[c] += delta;
        _count("claimSlash");
    }

    function warp(uint256 seed) external {
        uint256 step = seed % 2 == 0 ? 1 + ((seed >> 1) % 12 hours) : 1 + ((seed >> 1) % 3 days);
        vm.warp(block.timestamp + step);
        _count("warp");
    }

    /// @dev Jump to an exact boundary of one project (only forward in time).
    function warpToBoundary(uint256 pSeed, uint256 kind) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        Proj storage p = projs[i];
        MilestoneEscrow.Milestone memory m = p.e.getMilestone(p.e.currentMilestoneId());
        uint256[8] memory targets = [
            uint256(p.fd),
            uint256(p.fd) + 1,
            uint256(p.ad),
            uint256(p.ad) + 1,
            uint256(m.submissionDeadline),
            uint256(m.reviewDeadline),
            uint256(m.reviewDeadline) + 1,
            uint256(m.retryDeadline) + 1
        ];
        uint256 target = targets[kind % 8];
        if (target <= block.timestamp) revert NoEffect();
        vm.warp(target);
        _count("warp");
    }

    /// @dev Lifecycle driver: performs up to a few "next natural steps" of one project, reusing the
    /// public actions above (each step is an external self-call, so a no-effect step rolls back alone).
    /// Without it the random walk rarely reaches review, finalization and the payout paths.
    function advance(uint256 pSeed, uint256 seed) external {
        (bool has, uint256 i) = _pick(pSeed);
        if (!has) revert NoEffect();
        uint256 steps = 1 + (seed % 10);
        uint256 progressed;
        for (uint256 s; s < steps; ++s) {
            uint256 r = uint256(keccak256(abi.encode(seed, s)));
            if (_step(i, r)) ++progressed;
        }
        if (progressed == 0) revert NoEffect();
        _count("advance");
    }

    function _step(uint256 i, uint256 r) internal returns (bool) {
        Proj storage p = projs[i];
        MilestoneEscrow.ProjectState ps = p.e.projectState();
        if (ps == MilestoneEscrow.ProjectState.Funding) {
            if (!coordinator.isEnrolledEscrow(address(p.e)) && r % 8 != 0) {
                return _try(abi.encodeCall(this.enroll, (i)));
            }
            if (gContributed[i] < p.goal) return _try(abi.encodeCall(this.contribute, (i, r, r % 2 == 0 ? 0 : r)));
            if (block.timestamp <= p.ad && r % 6 != 0) return _try(abi.encodeCall(this.activate, (i)));
            // Funded but never activated: try the refund inside the window (must fail), then let the window lapse.
            if (_try(abi.encodeCall(this.triggerFundingRefund, (i)))) return true;
            if (block.timestamp <= p.ad) vm.warp(uint256(p.ad) + 1);
            return _try(abi.encodeCall(this.triggerFundingRefund, (i)));
        }
        if (ps == MilestoneEscrow.ProjectState.Active) {
            uint256 mid = p.e.currentMilestoneId();
            MilestoneEscrow.Milestone memory m = p.e.getMilestone(mid);
            if (
                m.state == MilestoneEscrow.MilestoneState.InProgress
                    || m.state == MilestoneEscrow.MilestoneState.Rejected
            ) {
                if (r % 10 != 0 && _try(abi.encodeCall(this.submit, (i, r)))) return true;
                return _try(abi.encodeCall(this.escrowTimeout, (i)));
            }
            if (m.state == MilestoneEscrow.MilestoneState.Approved) return _try(abi.encodeCall(this.finalize, (i)));
            // Submitted: invite, accept, decide (or let the review or the proposal lapse).
            if (coordinator.getProposal(p.id).open) {
                if (r % 7 == 0) return _try(abi.encodeCall(this.expireOrCancel, (i, true)));
                return _try(abi.encodeCall(this.accept, (i, r)));
            }
            if (coordinator.getProject(p.id).openReview != 0) {
                if (r % 3 == 0) {
                    if (block.timestamp <= m.reviewDeadline) vm.warp(uint256(m.reviewDeadline) + 1);
                    return _try(abi.encodeCall(this.settleTimeout, (i)));
                }
                // Approve or reject from bits not used by the settle branch above (2:1 approve).
                return _try(abi.encodeCall(this.decide, (i, (r >> 8) % 3 != 0)));
            }
            if (r % 9 == 0) return _try(abi.encodeCall(this.escrowTimeout, (i)));
            return _try(abi.encodeCall(this.propose, (i, r)));
        }
        // Terminal states: try every claim path once, starting at a random offset; stop at the first success.
        bytes[] memory claims = new bytes[](4 + contributors.length + reviewers.length + creators.length);
        uint256 c;
        claims[c++] = abi.encodeCall(this.withdrawCreator, (i));
        claims[c++] = abi.encodeCall(this.closeBudget, (i));
        claims[c++] = abi.encodeCall(this.claimProjectRefund, (i));
        claims[c++] = abi.encodeCall(this.expireOrCancel, (i, false));
        for (uint256 k; k < contributors.length; ++k) {
            claims[c++] = abi.encodeCall(this.claimRefund, (i, k));
        }
        for (uint256 k; k < reviewers.length; ++k) {
            claims[c++] = abi.encodeCall(this.claimRewards, (k));
        }
        for (uint256 k; k < creators.length; ++k) {
            claims[c++] = abi.encodeCall(this.claimSlash, (k));
        }
        for (uint256 k; k < claims.length; ++k) {
            if (_try(claims[(r + k) % claims.length])) return true;
        }
        return false;
    }

    function _try(bytes memory data) internal returns (bool success) {
        (success,) = address(this).call(data);
    }

    // ============================== checks (called by invariants) ==============================

    function projectCount() external view returns (uint256) {
        return projs.length;
    }

    function project(uint256 i) external view returns (Proj memory) {
        return projs[i];
    }

    function contributorList() external view returns (address[] memory) {
        return contributors;
    }

    function reviewerList() external view returns (address[] memory) {
        return reviewers;
    }

    function creatorList() external view returns (address[] memory) {
        return creators;
    }

    function coverageKeys() external view returns (bytes32[] memory) {
        return okKeys;
    }

    function logCoverage() external view {
        _log("projects", projs.length);
        for (uint256 k; k < okKeys.length; ++k) {
            _log(string(abi.encodePacked(okKeys[k])), ok[okKeys[k]]);
        }
    }

    // ============================== internals ==============================

    function _log(string memory label, uint256 value) internal view {
        (bool success,) = CONSOLE.staticcall(abi.encodeWithSignature("log(string,uint256)", label, value));
        success;
    }

    function _input(
        string memory slug,
        Proj memory p,
        MilestoneEscrow.MilestoneInput[] memory inputs,
        uint64 review,
        uint64 retry
    ) internal view returns (ProjectRegistry.ProjectInput memory) {
        return ProjectRegistry.ProjectInput(
            slug, keccak256("meta"), "ipfs://meta", address(coordinator), p.goal, p.fd, review, retry, inputs
        );
    }

    function _pick(uint256 seed) internal view returns (bool, uint256) {
        if (projs.length == 0) return (false, 0);
        return (true, seed % projs.length);
    }

    function _as(address from, address target, bytes memory data) internal returns (bool success) {
        vm.prank(from);
        (success,) = target.call(data);
    }

    function _count(bytes32 key) internal {
        ++ok[key];
    }

    function _lockedSnapshot() internal view returns (uint256[] memory values) {
        values = new uint256[](reviewers.length);
        for (uint256 k; k < reviewers.length; ++k) {
            values[k] = staking.lockedStake(reviewers[k]);
        }
    }

    function _milestone(MilestoneEscrow e, uint256 mid) internal view returns (MilestoneView memory v) {
        MilestoneEscrow.Milestone memory m = e.getMilestone(mid);
        v = MilestoneView(m.state, m.rejectionCount, m.reviewDeadline);
    }

    /// @dev I5 precondition: was the first rejection (decision or timeout) recorded no later than rd + 1?
    function _trackFirstRejection(uint256 i, uint256 mid, MilestoneView memory before) internal {
        MilestoneView memory afterView = _milestone(projs[i].e, mid);
        if (
            before.state == MilestoneEscrow.MilestoneState.Submitted && before.rc == 0 && afterView.rc == 1
                && afterView.state == MilestoneEscrow.MilestoneState.Rejected
        ) {
            gTimelyFirstRejection[i][mid] = block.timestamp <= uint256(before.rd) + 1;
        }
    }
}

contract IntegrationInvariantTest is TestBase {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    IntegrationVm internal constant hevm = IntegrationVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    uint256 internal constant ACTOR_BALANCE = 100_000e6;
    uint64 internal constant R = 48 hours;
    uint64 internal constant Y = 48 hours;

    MockUSDC internal token;
    ProjectRegistry internal registry;
    ReviewCoordinator internal coordinator;
    ReviewerStaking internal staking;
    IntegrationHandler internal handler;
    address[] internal everyone;
    uint256 internal distributed;
    address[] internal invariantTargets;

    function setUp() public {
        token = new MockUSDC(10_000_000e6);
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        staking = coordinator.staking();

        address[] memory creators = new address[](2);
        creators[0] = address(0xC1);
        creators[1] = address(0xC2);
        address[] memory contributors = new address[](3);
        contributors[0] = address(0xA1);
        contributors[1] = address(0xA2);
        contributors[2] = address(0xA3);
        address[] memory reviewers = new address[](3);
        reviewers[0] = address(0xB1);
        reviewers[1] = address(0xB2);
        reviewers[2] = address(0xB3);
        address stranger = address(0xD00D);

        for (uint256 k; k < creators.length; ++k) {
            _seed(creators[k]);
            vm.prank(creators[k]);
            token.approve(address(coordinator), type(uint256).max);
        }
        for (uint256 k; k < contributors.length; ++k) {
            _seed(contributors[k]);
        }
        for (uint256 k; k < reviewers.length; ++k) {
            _seed(reviewers[k]);
            vm.prank(reviewers[k]);
            token.approve(address(staking), type(uint256).max);
        }
        everyone.push(stranger);

        handler = new IntegrationHandler(token, registry, coordinator, creators, contributors, reviewers, stranger);
        // Warm start: two projects and staked reviewers, recorded through the handler's ghost ledgers.
        handler.createProject(uint256(keccak256("warm-0")));
        handler.createProject(uint256(keccak256("warm-1")));
        for (uint256 k; k < reviewers.length; ++k) {
            handler.stake(k, 199e6 + k * 100e6);
        }
        invariantTargets.push(address(handler));
    }

    function _seed(address actor) internal {
        token.transfer(actor, ACTOR_BALANCE);
        distributed += ACTOR_BALANCE;
        everyone.push(actor);
    }

    function targetContracts() external view returns (address[] memory) {
        return invariantTargets;
    }

    function targetSelectors() external view returns (FuzzSelector[] memory values) {
        bytes4[] memory s = new bytes4[](25);
        s[0] = IntegrationHandler.createProject.selector;
        s[1] = IntegrationHandler.enroll.selector;
        s[2] = IntegrationHandler.contribute.selector;
        s[3] = IntegrationHandler.activate.selector;
        s[4] = IntegrationHandler.triggerFundingRefund.selector;
        s[5] = IntegrationHandler.submit.selector;
        s[6] = IntegrationHandler.propose.selector;
        s[7] = IntegrationHandler.accept.selector;
        s[8] = IntegrationHandler.decide.selector;
        s[9] = IntegrationHandler.settleTimeout.selector;
        s[10] = IntegrationHandler.escrowTimeout.selector;
        s[11] = IntegrationHandler.expireOrCancel.selector;
        s[12] = IntegrationHandler.finalize.selector;
        s[13] = IntegrationHandler.claimRefund.selector;
        s[14] = IntegrationHandler.withdrawCreator.selector;
        s[15] = IntegrationHandler.claimRewards.selector;
        s[16] = IntegrationHandler.closeBudget.selector;
        s[17] = IntegrationHandler.claimProjectRefund.selector;
        s[18] = IntegrationHandler.stake.selector;
        s[19] = IntegrationHandler.requestWithdraw.selector;
        s[20] = IntegrationHandler.withdrawStake.selector;
        s[21] = IntegrationHandler.claimSlash.selector;
        s[22] = IntegrationHandler.warp.selector;
        s[23] = IntegrationHandler.warpToBoundary.selector;
        s[24] = IntegrationHandler.advance.selector;
        values = new FuzzSelector[](1);
        values[0] = FuzzSelector(address(handler), s);
    }

    // ------------------------------------------------------------------ I1
    /// @notice From fundingDeadline+1 an underfunded escrow, and from activationDeadline+1 a fully funded one,
    /// can always be moved out of Funding by anyone.
    function invariant_I1_FundingAlwaysHasAnExit() public {
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            if (p.e.projectState() != MilestoneEscrow.ProjectState.Funding) continue;
            bool funded = p.e.totalContributed() == p.goal;
            if (hevm.getBlockTimestamp() <= (funded ? p.ad : p.fd)) continue;
            uint256 snap = hevm.snapshotState();
            hevm.prank(address(0xE1E1));
            (bool success,) = address(p.e).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            hevm.revertToStateAndDelete(snap);
            require(success, "I1: funding escrow has no exit");
        }
    }

    // ------------------------------------------------------------------ I2
    function invariant_I2_NoOneWithdrawsMoreThanContributed() public view {
        address[] memory cs = handler.contributorList();
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            for (uint256 k; k < cs.length; ++k) {
                require(handler.gRefundRecv(i, cs[k]) <= handler.gContrib(i, cs[k]), "I2: refund > contribution");
                require(p.e.contributions(cs[k]) == handler.gContrib(i, cs[k]), "I2: contribution ledger drift");
            }
        }
    }

    // ------------------------------------------------------------------ I3
    function invariant_I3_EscrowConservation() public view {
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            MilestoneEscrow e = p.e;
            uint256 bal = token.balanceOf(address(e));
            require(e.totalCreatorWithdrawn() + e.totalRefunded() <= e.totalContributed(), "I3: outflow > inflow");
            require(bal == e.totalContributed() - e.totalCreatorWithdrawn() - e.totalRefunded(), "I3: balance drift");
            require(bal == handler.gEscrowIn(i) - handler.gEscrowOut(i), "I3: ghost balance drift");
            require(e.totalContributed() == handler.gContributed(i), "I3: ghost contributed drift");
            require(e.totalReleaseCredited() == handler.gReleased(i), "I3: ghost released drift");
            uint256 owed = e.creatorWithdrawable();
            if (e.projectState() == MilestoneEscrow.ProjectState.Refundable) {
                owed += e.remainingRefundPool();
                require(e.refundPool() == handler.gContributed(i) - handler.gReleased(i), "I3: refund pool model");
            }
            require(bal >= owed, "I3: escrow under-collateralized");
        }
    }

    // ------------------------------------------------------------------ I4
    function invariant_I4_ActivationAndFundedRefundWindowsDisjoint() public {
        require(!handler.vActivateAfterDeadline(), "I4: activation after activationDeadline");
        require(!handler.vActivateUnfunded(), "I4: activation while underfunded");
        require(!handler.vFundedRefundInsideWindow(), "I4: funded refund at t <= activationDeadline");
        require(!handler.vRefundBeforeFundingDeadline(), "I4: refund at t <= fundingDeadline");
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            if (p.e.projectState() != MilestoneEscrow.ProjectState.Funding) continue;
            if (p.e.totalContributed() != p.goal) continue;
            uint256 snap = hevm.snapshotState();
            (bool activated,) = address(p.e).call(abi.encodeCall(MilestoneEscrow.activateProject, ()));
            hevm.revertToStateAndDelete(snap);
            snap = hevm.snapshotState();
            (bool refunded,) = address(p.e).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
            hevm.revertToStateAndDelete(snap);
            require(!(activated && refunded), "I4: both activate and funded refund succeed");
            if (hevm.getBlockTimestamp() > p.fd) require(activated || refunded, "I4: funded escrow has neither path");
        }
    }

    // ------------------------------------------------------------------ I5
    function invariant_I5_MilestoneFitsBeforeNextDeadline() public view {
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            MilestoneEscrow e = p.e;
            require(e.getMilestone(0).submissionDeadline > e.activationDeadline(), "I5: D0 <= activationDeadline");
            for (uint256 k = 1; k < p.n; ++k) {
                require(
                    uint256(e.getMilestone(k).submissionDeadline)
                        >= uint256(e.getMilestone(k - 1).submissionDeadline) + 2 * R + Y + 1,
                    "I5: spacing"
                );
            }
            if (e.projectState() != MilestoneEscrow.ProjectState.Active) continue;
            uint256 mid = e.currentMilestoneId();
            if (mid + 1 >= p.n) continue;
            uint256 next = p.dl[mid + 1];
            MilestoneEscrow.Milestone memory m = e.getMilestone(mid);
            if (m.state == MilestoneEscrow.MilestoneState.Submitted && m.rejectionCount == 0) {
                require(uint256(m.reviewDeadline) + 1 + Y + R <= next, "I5: first review overruns next deadline");
            } else if (handler.gTimelyFirstRejection(i, mid)) {
                if (m.state == MilestoneEscrow.MilestoneState.Rejected) {
                    require(uint256(m.retryDeadline) + R <= next, "I5: retry window overruns next deadline");
                } else if (m.state == MilestoneEscrow.MilestoneState.Submitted) {
                    require(m.reviewDeadline <= next, "I5: second review overruns next deadline");
                }
            }
        }
    }

    // ------------------------------------------------------------------ H1
    function invariant_H1_NoFundsBeforeEnrollment() public view {
        require(!handler.vUnenrolledContribution(), "H1: contribution accepted before enrollment");
        require(!handler.vBadTermsAccepted(), "H1: escrow created with terms the Coordinator refuses");
        require(!handler.vOverfunded(), "H1: funding goal exceeded");
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            IntegrationHandler.Proj memory p = handler.project(i);
            if (coordinator.isEnrolledEscrow(address(p.e))) continue;
            require(p.e.totalContributed() == 0, "H1: unenrolled escrow holds contributions");
            require(token.balanceOf(address(p.e)) == 0, "H1: unenrolled escrow holds tokens");
            require(p.e.projectState() != MilestoneEscrow.ProjectState.Active, "H1: unenrolled escrow active");
        }
    }

    // ------------------------------------------------------------------ token ledger
    /// @notice mUSDC held by every Escrow, the Coordinator and Staking equals the independent ghost ledger,
    /// and nothing is created or destroyed across all participants.
    function invariant_TokenLedger_MatchesGhost() public view {
        require(!handler.vBudgetMismatch(), "LEDGER: enrollment budget mismatch");
        require(!handler.vPayoutMismatch(), "LEDGER: payout delta mismatch");
        uint256 n = handler.projectCount();
        uint256 escrows;
        for (uint256 i; i < n; ++i) {
            escrows += token.balanceOf(address(handler.project(i).e));
        }
        uint256 coord = token.balanceOf(address(coordinator));
        uint256 stak = token.balanceOf(address(staking));
        require(coord == handler.gCoordIn() - handler.gCoordOut(), "LEDGER: coordinator ghost drift");
        require(
            coord
                == coordinator.totalAvailable() + coordinator.totalReserved() + coordinator.totalRefundable()
                    + coordinator.totalRewardCredit(),
            "LEDGER: coordinator buckets"
        );
        require(stak == handler.gStakingIn() - handler.gStakingOut(), "LEDGER: staking ghost drift");
        require(stak == staking.totalPrincipal() + staking.totalSlashCredit(), "LEDGER: staking buckets");

        address[] memory rs = handler.reviewerList();
        for (uint256 k; k < rs.length; ++k) {
            require(
                coordinator.rewardCredit(rs[k]) == handler.gRewardEarned(rs[k]) - handler.gRewardRecv(rs[k]),
                "LEDGER: reward credit model"
            );
            require(
                staking.principal(rs[k])
                    == handler.gStakeIn(rs[k]) - handler.gStakeOut(rs[k]) - handler.gSlashed(rs[k]),
                "LEDGER: principal model"
            );
        }
        address[] memory cs = handler.creatorList();
        for (uint256 k; k < cs.length; ++k) {
            require(
                staking.slashCredit(cs[k]) == handler.gSlashEarned(cs[k]) - handler.gSlashRecv(cs[k]),
                "LEDGER: slash credit model"
            );
        }

        uint256 held = escrows + coord + stak;
        for (uint256 k; k < everyone.length; ++k) {
            held += token.balanceOf(everyone[k]);
        }
        require(held == distributed, "LEDGER: global conservation");
    }

    // ------------------------------------------------------------------ stake locking
    function invariant_StakeLockedOnlyAfterAccept() public view {
        require(!handler.vLockWithoutAccept(), "STAKE: proposeReview changed locked stake");
        require(!handler.vAcceptLockMismatch(), "STAKE: acceptReview did not lock exactly one bond");
        require(!handler.vWrongAcceptor(), "STAKE: non-proposed reviewer accepted");
        address[] memory rs = handler.reviewerList();
        uint256 locked;
        for (uint256 k; k < rs.length; ++k) {
            uint256 l = staking.lockedStake(rs[k]);
            require(l == handler.gLocked(rs[k]), "STAKE: locked stake != ghost");
            require(l == staking.activeReviewCount(rs[k]) * staking.BOND_PER_REVIEW(), "STAKE: lock count");
            locked += l;
        }
        uint256 open;
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            bytes32 reviewId = coordinator.getProject(handler.project(i).id).openReview;
            if (reviewId == 0) continue;
            require(
                coordinator.getReview(reviewId).state == ReviewCoordinator.ReviewState.Accepted,
                "STAKE: open review not Accepted"
            );
            ++open;
        }
        require(locked == open * staking.BOND_PER_REVIEW(), "STAKE: locks != accepted open reviews");
    }

    // ------------------------------------------------------------------ liveness
    /// @notice No project is stuck: using only permissionless calls (plus each party's own claims) and
    /// time, every project reaches a terminal state and every mUSDC in Escrows, Coordinator and Staking
    /// leaves to its owner. Runs inside a snapshot, so the fuzzed state is untouched.
    function invariant_NoStuckProject_AllFundsCanExit() public {
        uint256 snap = hevm.snapshotState();
        uint256 n = handler.projectCount();
        for (uint256 i; i < n; ++i) {
            _drainProject(handler.project(i));
        }
        address[] memory rs = handler.reviewerList();
        for (uint256 k; k < rs.length; ++k) {
            require(staking.lockedStake(rs[k]) == 0, "LIVE: stake still locked after drain");
            if (coordinator.rewardCredit(rs[k]) != 0) {
                _must(rs[k], address(coordinator), abi.encodeCall(ReviewCoordinator.claimRewards, ()), "LIVE: reward");
            }
            if (staking.pendingWithdrawal(rs[k]) != 0) {
                _must(rs[k], address(staking), abi.encodeCall(ReviewerStaking.cancelWithdraw, ()), "LIVE: cancel");
            }
            uint256 principal = staking.principal(rs[k]);
            if (principal != 0) {
                _must(
                    rs[k],
                    address(staking),
                    abi.encodeCall(ReviewerStaking.requestWithdraw, (principal)),
                    "LIVE: request withdraw"
                );
            }
        }
        hevm.warp(hevm.getBlockTimestamp() + staking.WITHDRAWAL_DELAY());
        for (uint256 k; k < rs.length; ++k) {
            if (staking.pendingWithdrawal(rs[k]) != 0) {
                _must(rs[k], address(staking), abi.encodeCall(ReviewerStaking.withdraw, ()), "LIVE: withdraw");
            }
        }
        address[] memory cs = handler.creatorList();
        for (uint256 k; k < cs.length; ++k) {
            if (staking.slashCredit(cs[k]) != 0) {
                _must(cs[k], address(staking), abi.encodeCall(ReviewerStaking.claimSlashCredit, ()), "LIVE: slash");
            }
        }
        for (uint256 i; i < n; ++i) {
            require(token.balanceOf(address(handler.project(i).e)) == 0, "LIVE: escrow not drained");
        }
        require(token.balanceOf(address(coordinator)) == 0, "LIVE: coordinator not drained");
        require(token.balanceOf(address(staking)) == 0, "LIVE: staking not drained");
        hevm.revertToStateAndDelete(snap);
    }

    function afterInvariant() public view {
        handler.logCoverage();
    }

    /// @dev Coverage evidence across many sequences. forge only shows afterInvariant logs for the last run,
    /// so this replays PROBE_RUNS pseudo-random sequences of PROBE_DEPTH calls (uniform over the same
    /// target selectors, like the invariant fuzzer), checks every invariant after each sequence, sums the
    /// handler's success counters across sequences and requires each lifecycle path to be reached.
    /// Each sequence runs in its own external call (fresh memory) and is rolled back afterwards.
    function test_LifecycleCoverageProbe() public {
        uint256 runs = 64;
        uint256 depth = 64;
        bytes32[] memory keys = handler.coverageKeys();
        uint256[] memory total = new uint256[](keys.length + 1);
        // setUp's warm start (2 projects, 3 stakes) is already in the counters: count only what a run adds.
        uint256[] memory base = new uint256[](keys.length + 1);
        for (uint256 k; k < keys.length; ++k) {
            base[k] = handler.ok(keys[k]);
        }
        base[keys.length] = handler.projectCount();
        for (uint256 run; run < runs; ++run) {
            uint256[] memory counts = this.probeRun(run, depth);
            for (uint256 k; k < counts.length; ++k) {
                total[k] += counts[k] - base[k];
            }
        }
        _probeLog("probe.runs", runs);
        _probeLog("probe.depth", depth);
        _probeLog("projects", total[keys.length]);
        for (uint256 k; k < keys.length; ++k) {
            _probeLog(string(abi.encodePacked(keys[k])), total[k]);
        }
        bytes32[17] memory required = [
            bytes32("create"),
            "enroll",
            "contribute",
            "activate",
            "fundingRefund",
            "submit",
            "retrySubmit",
            "propose",
            "accept",
            "approve",
            "reject",
            "settleTimeout",
            "escrowTimeout",
            "finalize",
            "completed",
            "claimRefund",
            "withdrawCreator"
        ];
        for (uint256 q; q < required.length; ++q) {
            uint256 hit;
            for (uint256 k; k < keys.length; ++k) {
                if (keys[k] == required[q]) hit = total[k];
            }
            require(hit > 0, string(abi.encodePacked("probe: path never reached: ", required[q])));
        }
    }

    /// @dev One probe sequence; external so its memory is released. Not a fuzz target (not in targetContracts).
    function probeRun(uint256 run, uint256 depth) external returns (uint256[] memory counts) {
        uint256 snap = hevm.snapshotState();
        bytes4[] memory sel = this.targetSelectors()[0].selectors;
        for (uint256 d; d < depth; ++d) {
            uint256 r = uint256(keccak256(abi.encode("probe", run, d)));
            bytes4 s = sel[r % sel.length];
            uint256 a = uint256(keccak256(abi.encode(r, 1)));
            uint256 b = uint256(keccak256(abi.encode(r, 2)));
            if (s == IntegrationHandler.decide.selector || s == IntegrationHandler.expireOrCancel.selector) b %= 2;
            (bool success,) =
                address(handler).call(abi.encodeWithSelector(s, a, b, uint256(keccak256(abi.encode(r, 3)))));
            success;
        }
        invariant_I1_FundingAlwaysHasAnExit();
        invariant_I2_NoOneWithdrawsMoreThanContributed();
        invariant_I3_EscrowConservation();
        invariant_I4_ActivationAndFundedRefundWindowsDisjoint();
        invariant_I5_MilestoneFitsBeforeNextDeadline();
        invariant_H1_NoFundsBeforeEnrollment();
        invariant_TokenLedger_MatchesGhost();
        invariant_StakeLockedOnlyAfterAccept();
        invariant_NoStuckProject_AllFundsCanExit();
        bytes32[] memory keys = handler.coverageKeys();
        counts = new uint256[](keys.length + 1);
        for (uint256 k; k < keys.length; ++k) {
            counts[k] = handler.ok(keys[k]);
        }
        counts[keys.length] = handler.projectCount();
        hevm.revertToStateAndDelete(snap);
    }

    function _probeLog(string memory label, uint256 value) internal view {
        (bool success,) = address(0x000000000000000000636F6e736F6c652e6c6f67)
            .staticcall(abi.encodeWithSignature("log(string,uint256)", label, value));
        success;
    }

    function _drainProject(IntegrationHandler.Proj memory p) internal {
        MilestoneEscrow e = p.e;
        address anyone = address(0xE2E2);
        for (uint256 step; step < 24; ++step) {
            MilestoneEscrow.ProjectState state = e.projectState();
            if (state == MilestoneEscrow.ProjectState.Completed || state == MilestoneEscrow.ProjectState.Refundable) {
                break;
            }
            if (state == MilestoneEscrow.ProjectState.Funding) {
                _after(p.ad);
                _must(anyone, address(e), abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()), "LIVE: funding");
                continue;
            }
            uint256 mid = e.currentMilestoneId();
            MilestoneEscrow.Milestone memory m = e.getMilestone(mid);
            if (m.state == MilestoneEscrow.MilestoneState.Approved) {
                _must(anyone, address(e), abi.encodeCall(MilestoneEscrow.finalizeMilestone, (mid)), "LIVE: finalize");
            } else if (m.state == MilestoneEscrow.MilestoneState.InProgress) {
                _after(m.submissionDeadline);
                _must(anyone, address(e), abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (mid)), "LIVE: t0");
            } else if (m.state == MilestoneEscrow.MilestoneState.Rejected) {
                _after(m.retryDeadline);
                _must(anyone, address(e), abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (mid)), "LIVE: t1");
            } else if (m.state == MilestoneEscrow.MilestoneState.Submitted) {
                _after(m.reviewDeadline);
                bytes32 open = coordinator.getProject(p.id).openReview;
                if (open != 0) {
                    _must(
                        anyone,
                        address(coordinator),
                        abi.encodeCall(ReviewCoordinator.settleTimeout, (open)),
                        "LIVE: st"
                    );
                } else {
                    _must(
                        anyone, address(e), abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (mid)), "LIVE: t2"
                    );
                }
            } else {
                revert("LIVE: unexpected milestone state");
            }
        }
        MilestoneEscrow.ProjectState finalState = e.projectState();
        require(
            finalState == MilestoneEscrow.ProjectState.Completed
                || finalState == MilestoneEscrow.ProjectState.Refundable,
            "LIVE: project did not reach a terminal state"
        );

        ReviewCoordinator.Project memory cp = coordinator.getProject(p.id);
        if (cp.exists) {
            if (cp.openProposal != 0) {
                _must(
                    anyone,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.expireProposal, (cp.openProposal)),
                    "LIVE: expire"
                );
            }
            if (cp.openReview != 0) {
                _after(coordinator.getReview(cp.openReview).snapshot.deadline);
                _must(
                    anyone,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.settleTimeout, (cp.openReview)),
                    "LIVE: reconcile"
                );
            }
            if (!coordinator.getProject(p.id).closed) {
                _must(
                    anyone,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.closeProjectBudget, (p.id)),
                    "LIVE: close"
                );
            }
            if (coordinator.getProject(p.id).refundable != 0) {
                _must(
                    p.creator,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.claimProjectRefund, (p.id)),
                    "LIVE: budget refund"
                );
            }
            cp = coordinator.getProject(p.id);
            require(cp.available == 0 && cp.reserved == 0 && cp.refundable == 0, "LIVE: coordinator budget left");
        }

        if (e.creatorWithdrawable() != 0) {
            _must(p.creator, address(e), abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()), "LIVE: creator");
        }
        if (e.projectState() == MilestoneEscrow.ProjectState.Refundable) {
            address[] memory cs = handler.contributorList();
            for (uint256 k; k < cs.length; ++k) {
                if (e.contributions(cs[k]) != 0 && !e.refundClaimed(cs[k])) {
                    _must(cs[k], address(e), abi.encodeCall(MilestoneEscrow.claimRefund, ()), "LIVE: refund");
                }
            }
        }
    }

    function _after(uint256 deadline) internal {
        if (hevm.getBlockTimestamp() <= deadline) hevm.warp(deadline + 1);
    }

    function _must(address from, address target, bytes memory data, string memory reason) internal {
        hevm.prank(from);
        (bool success,) = target.call(data);
        require(success, reason);
    }
}
