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
    function pauseGasMetering() external;
}

/// @notice Drives the REAL ProjectRegistry, ReviewCoordinator and ReviewerStaking (no mocks besides MockUSDC).
/// Ghost ledgers are measured from token balance deltas of the recipients, independently of the
/// contracts' own accounting, and compared against that accounting by the invariant test.
contract IntegrationHandler {
    IntegrationVm internal constant vm = IntegrationVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    /// @dev forge console address (no forge-std in this repo); low-level call, it has no code.
    address internal constant CONSOLE = 0x000000000000000000636F6e736F6c652e6c6f67;

    uint256 internal constant MAX_PROJECTS = 10;
    /// @dev One action in CHAOS keeps a uniformly random (usually illegal) target, to exercise the revert paths.
    uint256 internal constant CHAOS = 8;
    uint256 internal constant MAX_MILESTONES = 3;
    uint64 internal constant R = 48 hours; // Coordinator REVIEW_PERIOD
    uint64 internal constant Y = 48 hours; // Coordinator RETRY_PERIOD
    uint256 internal constant BOND = 100e6;
    uint256 internal constant REWARD = 10e6;
    uint256 internal constant SLASH = 10e6;

    /// @dev Actions that need a project in a particular state (see `_legal`).
    enum Act {
        Enroll,
        Contribute,
        Activate,
        FundingRefund,
        Submit,
        Propose,
        Accept,
        Decide,
        Settle,
        EscrowTimeout,
        CloseProposal,
        Finalize,
        ClaimRefund,
        WithdrawCreator,
        CloseBudget,
        ClaimBudget
    }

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
        uint256 born; // T0: block.timestamp at creation, the origin of the numeric exit bounds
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
    /// @dev Projects built by setUp; later ones went through their whole life inside the sequence.
    uint256 public warmProjects;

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
    mapping(uint256 => uint256) public gContributorCount;
    mapping(uint256 => mapping(address => bool)) public gClaimed;

    // ---- entitlement model: what each party is owed, never read from the Escrow or from observed payouts ----
    mapping(uint256 => uint256) public gCreatorRecv;
    mapping(uint256 => uint256) public mCreatorPaid;
    mapping(uint256 => uint256) public mRefundPaid;
    mapping(uint256 => uint256) public mPrincipalPaid;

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
        bytes32[43] memory keys = [
            bytes32("create"),
            "badTermsRejected",
            "badD0Rejected",
            "badSpacingRejected",
            "badScheduleAccepted",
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
            "advance",
            "fallback",
            "multiMsCompleted",
            "multiFunderDone",
            "multiFunderRefund",
            "partialRefund",
            "msReleased",
            "coldCompleted",
            "fundingCapRejected",
            "projectCapRejected",
            "atCapCreated",
            "overCapAccepted"
        ];
        for (uint256 k; k < keys.length; ++k) {
            okKeys.push(keys[k]);
        }
    }

    // ============================== actions ==============================

    /// @dev Called once by setUp. Not a fuzz target.
    function endWarmStart() external {
        warmProjects = projs.length;
    }

    function createProject(uint256 seed) public {
        if (projs.length >= MAX_PROJECTS) return _natural(seed);
        // The fuzzer favours small seeds, whose high bits are all zero: spread them (setUp picks exact seeds).
        if (warmProjects != 0) seed = _mix(seed);
        Proj memory p;
        p.creator = creators[seed % creators.length];
        p.born = block.timestamp;
        p.n = 1 + ((seed >> 8) % MAX_MILESTONES);
        p.fd = uint64(block.timestamp + 1 hours + ((seed >> 16) % 14 days));
        p.ad = p.fd + 7 days;
        uint64 previous = p.ad;
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](p.n);
        for (uint256 i; i < p.n; ++i) {
            p.alloc[i] = (1 + ((seed >> (32 + 8 * i)) % 60)) * 1e6;
            uint64 gap = uint64((seed >> (64 + 16 * i)) % 4 days);
            // Milestone 0 at least 1 day after activationDeadline; later ones at least 2R + Y + 1 day apart.
            p.dl[i] = i == 0 ? previous + 1 days + gap : previous + 2 * R + Y + 1 days + gap;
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

        if (warmProjects != 0 && (seed >> 124) % 3 == 0 && _badSchedule(p, inputs, string(slug), seed >> 128)) return;
        if (warmProjects != 0 && (seed >> 200) % 6 == 0 && _overCap(p, inputs, string(slug), seed >> 208)) return;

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

    /// @dev Tries a schedule breaking exactly one deadline rule, half of the time by one second only. If the
    /// registry accepts it the project is kept, so that I5 judges a real escrow rather than a handler flag.
    function _badSchedule(Proj memory p, MilestoneEscrow.MilestoneInput[] memory inputs, string memory slug, uint256 r)
        internal
        returns (bool)
    {
        uint256 k = r % p.n;
        uint64 short = (r >> 8) % 2 == 0 ? 0 : uint64((r >> 16) % 6 days);
        uint64 valid = p.dl[k];
        // Milestone 0 less than 1 day after activationDeadline, or a later one less than 2R + Y + 1 day after its
        // predecessor.
        p.dl[k] = (k == 0 ? p.ad : p.dl[k - 1] + 2 * R + Y) + 1 days - 1 - short;
        inputs[k].submissionDeadline = p.dl[k];
        vm.prank(p.creator);
        (bool success, bytes memory ret) =
            address(registry).call(abi.encodeCall(ProjectRegistry.createProject, (_input(slug, p, inputs, R, Y))));
        if (!success) {
            p.dl[k] = valid;
            inputs[k].submissionDeadline = valid;
            _count(k == 0 ? bytes32("badD0Rejected") : bytes32("badSpacingRejected"));
            return false;
        }
        address escrow;
        (p.id, escrow) = abi.decode(ret, (bytes32, address));
        p.e = MilestoneEscrow(escrow);
        projs.push(p);
        _count("badScheduleAccepted");
        return true;
    }

    /// @dev Tries terms above one duration cap (funding, or last deadline when there is one milestone), often by one
    /// second only; everything else stays valid. An escrow that gets through is kept, so that the numeric bounds of
    /// I1 and NoStuck judge it. After a refusal, one attempt in four creates the project exactly at the cap.
    function _overCap(Proj memory p, MilestoneEscrow.MilestoneInput[] memory inputs, string memory slug, uint256 r)
        internal
        returns (bool)
    {
        bool project = p.n == 1 && (r >> 3) % 4 != 0;
        uint64 over = (r >> 1) % 2 == 0 ? 1 : uint64(1 + (r >> 8) % 300 days);
        Proj memory valid = abi.decode(abi.encode(p), (Proj));
        uint64 shift = project ? uint64(block.timestamp + 730 days) - p.dl[0] : uint64(block.timestamp + 90 days) - p.fd;
        _shift(p, inputs, project, shift + over);
        if (_tryCreate(p, inputs, slug)) {
            _count("overCapAccepted");
            return true;
        }
        _count(project ? bytes32("projectCapRejected") : bytes32("fundingCapRejected"));
        (p.fd, p.ad, p.dl) = (valid.fd, valid.ad, valid.dl);
        bool atCap = (r >> 2) % 4 == 0;
        _shift(p, inputs, project, atCap ? shift : 0);
        if (!atCap) return false;
        if (!_tryCreate(p, inputs, slug)) revert NoEffect();
        _count("atCapCreated");
        return true;
    }

    /// @dev Moves the whole schedule, or only the milestone deadline, later by `by` seconds.
    function _shift(Proj memory p, MilestoneEscrow.MilestoneInput[] memory inputs, bool onlyDeadline, uint64 by)
        internal
        pure
    {
        if (!onlyDeadline) (p.fd, p.ad) = (p.fd + by, p.ad + by);
        for (uint256 i; i < p.n; ++i) {
            p.dl[i] += by;
            inputs[i].submissionDeadline = p.dl[i];
        }
    }

    function _tryCreate(Proj memory p, MilestoneEscrow.MilestoneInput[] memory inputs, string memory slug)
        internal
        returns (bool success)
    {
        bytes memory ret;
        vm.prank(p.creator);
        (success, ret) =
            address(registry).call(abi.encodeCall(ProjectRegistry.createProject, (_input(slug, p, inputs, R, Y))));
        if (!success) return false;
        address escrow;
        (p.id, escrow) = abi.decode(ret, (bytes32, address));
        p.e = MilestoneEscrow(escrow);
        projs.push(p);
    }

    function enroll(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.Enroll);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Contribute);
        if (!has) return _natural(pSeed);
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
        if (gContrib[i][actor] == 0) ++gContributorCount[i];
        gContrib[i][actor] += delta;
        _count("contribute");
    }

    function activate(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.Activate);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.activateProject, ()))) revert NoEffect();
        if (block.timestamp > p.ad) vActivateAfterDeadline = true;
        if (gContributed[i] != p.goal) vActivateUnfunded = true;
        _count("activate");
    }

    function triggerFundingRefund(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.FundingRefund);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Submit);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Propose);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        address r = _eligibleReviewer(rSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Accept);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Decide);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.Settle);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.EscrowTimeout);
        if (!has) return _natural(pSeed);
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
        (bool has, uint256 i) = _pickFor(pSeed, Act.CloseProposal);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        ReviewCoordinator.Proposal memory pr = coordinator.getProposal(p.id);
        if (!pr.open) revert NoEffect();
        // Only the creator can close a live proposal; expiry needs acceptBy to pass or the snapshot to go stale.
        if (!cancel && pSeed >= projs.length && !_chaos(pSeed) && block.timestamp <= pr.acceptBy) cancel = true;
        bool done = cancel
            ? _as(p.creator, address(coordinator), abi.encodeCall(ReviewCoordinator.cancelProposal, (pr.id)))
            : _as(stranger, address(coordinator), abi.encodeCall(ReviewCoordinator.expireProposal, (pr.id)));
        if (!done) revert NoEffect();
        _count("expireOrCancel");
    }

    function finalize(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.Finalize);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        uint256 mid = p.e.currentMilestoneId();
        if (!_as(stranger, address(p.e), abi.encodeCall(MilestoneEscrow.finalizeMilestone, (mid)))) revert NoEffect();
        gReleased[i] += p.alloc[mid];
        _count("finalize");
        if (p.e.projectState() == MilestoneEscrow.ProjectState.Completed) {
            _count("completed");
            if (i >= warmProjects) _count("coldCompleted");
            if (p.n > 1) _count("multiMsCompleted");
            if (gContributorCount[i] > 1) _count("multiFunderDone");
        } else {
            _count("msReleased");
        }
    }

    function claimRefund(uint256 pSeed, uint256 aSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.ClaimRefund);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        address actor = _refundActor(i, aSeed);
        uint256 before = token.balanceOf(actor);
        uint256 custody = token.balanceOf(address(p.e));
        if (!_as(actor, address(p.e), abi.encodeCall(MilestoneEscrow.claimRefund, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(actor) - before;
        if (custody - token.balanceOf(address(p.e)) != delta) vPayoutMismatch = true;
        gEscrowOut[i] += delta;
        gRefundRecv[i][actor] += delta;
        if (!gClaimed[i][actor]) {
            uint256 pool = gContributed[i] - gReleased[i] - mRefundPaid[i];
            uint256 principal = gContrib[i][actor];
            mRefundPaid[i] += principal == 0 ? 0 : pool * principal / (gContributed[i] - mPrincipalPaid[i]);
            mPrincipalPaid[i] += principal;
        }
        gClaimed[i][actor] = true;
        _count("claimRefund");
        if (gReleased[i] != 0) _count("partialRefund");
        if (gContributorCount[i] > 1) _count("multiFunderRefund");
    }

    function withdrawCreator(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.WithdrawCreator);
        if (!has) return _natural(pSeed);
        Proj storage p = projs[i];
        uint256 before = token.balanceOf(p.creator);
        uint256 custody = token.balanceOf(address(p.e));
        if (!_as(p.creator, address(p.e), abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()))) {
            revert NoEffect();
        }
        uint256 delta = token.balanceOf(p.creator) - before;
        if (custody - token.balanceOf(address(p.e)) != delta) vPayoutMismatch = true;
        gEscrowOut[i] += delta;
        gCreatorRecv[i] += delta;
        mCreatorPaid[i] = gReleased[i];
        _count("withdrawCreator");
    }

    function claimRewards(uint256 rSeed) external {
        uint256 len = reviewers.length;
        uint256 k = rSeed % len;
        if (rSeed >= len && !_chaos(rSeed)) {
            uint256 tries;
            while (tries < len && coordinator.rewardCredit(reviewers[k]) == 0) {
                k = (k + 1) % len;
                ++tries;
            }
            if (tries == len) return _natural(rSeed);
        }
        address r = reviewers[k];
        uint256 before = token.balanceOf(r);
        if (!_as(r, address(coordinator), abi.encodeCall(ReviewCoordinator.claimRewards, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(r) - before;
        gCoordOut += delta;
        gRewardRecv[r] += delta;
        _count("claimRewards");
    }

    function closeBudget(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.CloseBudget);
        if (!has) return _natural(pSeed);
        if (!_as(stranger, address(coordinator), abi.encodeCall(ReviewCoordinator.closeProjectBudget, (projs[i].id)))) {
            revert NoEffect();
        }
        _count("closeBudget");
    }

    function claimProjectRefund(uint256 pSeed) external {
        (bool has, uint256 i) = _pickFor(pSeed, Act.ClaimBudget);
        if (!has) return _natural(pSeed);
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
        uint256 k = rSeed % reviewers.length;
        uint256 amount = 1 + (amountSeed % 300e6);
        if (!_chaos(rSeed)) {
            uint256 tries;
            while (tries < reviewers.length && !_canRequestWithdraw(reviewers[k])) {
                k = (k + 1) % reviewers.length;
                ++tries;
            }
            if (tries == reviewers.length) return _natural(rSeed);
            amount = 1 + (amountSeed % staking.availableStake(reviewers[k]));
        }
        address r = reviewers[k];
        if (!_as(r, address(staking), abi.encodeCall(ReviewerStaking.requestWithdraw, (amount)))) revert NoEffect();
        _count("requestWithdraw");
    }

    function withdrawStake(uint256 rSeed) external {
        uint256 k = rSeed % reviewers.length;
        if (!_chaos(rSeed)) {
            uint256 tries;
            while (tries < reviewers.length && staking.pendingWithdrawal(reviewers[k]) == 0) {
                k = (k + 1) % reviewers.length;
                ++tries;
            }
            if (tries == reviewers.length) return _natural(rSeed);
            uint256 readyAt = staking.withdrawalReadyAt(reviewers[k]);
            if (block.timestamp < readyAt) {
                if (_mix(rSeed) % 3 != 0) return _natural(rSeed);
                vm.warp(readyAt);
            }
        }
        address r = reviewers[k];
        uint256 before = token.balanceOf(r);
        if (!_as(r, address(staking), abi.encodeCall(ReviewerStaking.withdraw, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(r) - before;
        gStakingOut += delta;
        gStakeOut[r] += delta;
        _count("withdrawStake");
    }

    function claimSlash(uint256 cSeed) external {
        uint256 len = creators.length;
        uint256 k = cSeed % len;
        if (cSeed >= len && !_chaos(cSeed)) {
            uint256 tries;
            while (tries < len && staking.slashCredit(creators[k]) == 0) {
                k = (k + 1) % len;
                ++tries;
            }
            if (tries == len) return _natural(cSeed);
        }
        address c = creators[k];
        uint256 before = token.balanceOf(c);
        if (!_as(c, address(staking), abi.encodeCall(ReviewerStaking.claimSlashCredit, ()))) revert NoEffect();
        uint256 delta = token.balanceOf(c) - before;
        gStakingOut += delta;
        gSlashRecv[c] += delta;
        _count("claimSlash");
    }

    function warp(uint256 seed) external {
        uint256 step = seed % 4 != 0 ? 1 + ((seed >> 1) % 12 hours) : 1 + ((seed >> 1) % 3 days);
        vm.warp(block.timestamp + step);
        _count("warp");
    }

    /// @dev Jump to an exact boundary (only forward in time): the requested project and kind when it is
    /// still ahead, otherwise the nearest boundary of any project.
    function warpToBoundary(uint256 pSeed, uint256 kind) external {
        uint256 n = projs.length;
        if (n == 0) revert NoEffect();
        uint256 best = _boundaries(pSeed % n)[kind % 8];
        // A far jump times out every open project at once, so most of them are replaced by the nearest boundary.
        if (best <= block.timestamp || (best > block.timestamp + 5 days && _mix(pSeed) % 4 != 0)) {
            best = type(uint256).max;
            for (uint256 i; i < n; ++i) {
                uint256[8] memory targets = _boundaries(i);
                for (uint256 k; k < 8; ++k) {
                    if (targets[k] > block.timestamp && targets[k] < best) best = targets[k];
                }
            }
        }
        if (best == type(uint256).max) revert NoEffect();
        vm.warp(best);
        _count("warp");
    }

    function _boundaries(uint256 i) internal view returns (uint256[8] memory) {
        Proj storage p = projs[i];
        MilestoneEscrow.Milestone memory m = p.e.getMilestone(p.e.currentMilestoneId());
        return [
            uint256(p.fd),
            uint256(p.fd) + 1,
            uint256(p.ad),
            uint256(p.ad) + 1,
            uint256(m.submissionDeadline),
            uint256(m.reviewDeadline),
            uint256(m.reviewDeadline) + 1,
            uint256(m.retryDeadline) + 1
        ];
    }

    /// @dev Lifecycle driver: performs up to a few "next natural steps" of one project, reusing the
    /// public actions above (each step is an external self-call, so a no-effect step rolls back alone).
    /// Without it the random walk rarely reaches review, finalization and the payout paths.
    function advance(uint256 pSeed, uint256 seed) external {
        if (projs.length == 0) revert NoEffect();
        uint256 i = pSeed % projs.length;
        for (uint256 k; k < projs.length && !_live(i) && pSeed % 4 != 0; ++k) {
            i = (i + 1) % projs.length; // mostly drive projects still in progress
        }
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
            if (gContributed[i] < p.goal) {
                if (_try(abi.encodeCall(this.contribute, (i, r >> 16, r % 4 == 0 ? 0 : r >> 32)))) return true;
                return _try(abi.encodeCall(this.triggerFundingRefund, (i))); // funding closed underfunded
            }
            if (block.timestamp <= p.ad && r % 6 != 0) return _try(abi.encodeCall(this.activate, (i)));
            // Funded but never activated: try the refund inside the window (must fail), then let the window lapse.
            if (_try(abi.encodeCall(this.triggerFundingRefund, (i)))) return true;
            _passed(p.ad);
            return _try(abi.encodeCall(this.triggerFundingRefund, (i)));
        }
        if (ps == MilestoneEscrow.ProjectState.Active) {
            uint256 mid = p.e.currentMilestoneId();
            MilestoneEscrow.Milestone memory m = p.e.getMilestone(mid);
            if (
                m.state == MilestoneEscrow.MilestoneState.InProgress
                    || m.state == MilestoneEscrow.MilestoneState.Rejected
            ) {
                if (r % 24 != 0 && _try(abi.encodeCall(this.submit, (i, r)))) return true;
                // The creator misses the submission or the retry deadline.
                _passed(m.state == MilestoneEscrow.MilestoneState.InProgress ? m.submissionDeadline : m.retryDeadline);
                return _try(abi.encodeCall(this.escrowTimeout, (i)));
            }
            if (m.state == MilestoneEscrow.MilestoneState.Approved) return _try(abi.encodeCall(this.finalize, (i)));
            // Submitted: invite, accept, decide (or let the review or the proposal lapse).
            if (coordinator.getProposal(p.id).open) {
                if (r % 7 == 0) return _try(abi.encodeCall(this.expireOrCancel, (i, true)));
                if (_try(abi.encodeCall(this.accept, (i, r)))) return true;
                if (_try(abi.encodeCall(this.expireOrCancel, (i, false)))) return true;
                return _try(abi.encodeCall(this.stake, (r, r >> 8))); // proposed reviewer lacks stake
            }
            bytes32 openReview = coordinator.getProject(p.id).openReview;
            if (openReview != 0) {
                // Approve or reject from bits not used by the settle branch (2:1 approve).
                if (r % 5 != 0 && _try(abi.encodeCall(this.decide, (i, (r >> 8) % 3 != 0)))) return true;
                _passed(coordinator.getReview(openReview).snapshot.deadline);
                return _try(abi.encodeCall(this.settleTimeout, (i)));
            }
            if (r % 10 != 0 && _try(abi.encodeCall(this.propose, (i, r)))) return true;
            // Nobody reviews: the permissionless escrow timeout applies.
            _passed(m.reviewDeadline);
            return _try(abi.encodeCall(this.escrowTimeout, (i)));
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

    /// @dev Chooses the project an action applies to. A seed below the project count names that project
    /// (used by `_step` and setUp); one seed in CHAOS picks uniformly, whatever the state; the rest pick a
    /// project where the action is legal now, or (deadline-driven actions) becomes legal by letting time pass.
    /// Legality only guides the choice: no check of the invariants depends on it.
    function _pickFor(uint256 seed, Act act) internal returns (bool, uint256) {
        uint256 n = projs.length;
        if (n == 0) return (false, 0);
        if (seed < n) return (true, seed);
        uint256 offset = seed % n;
        if (_chaos(seed)) return (true, offset);
        for (uint256 k; k < n; ++k) {
            uint256 i = (offset + k) % n;
            if (_legal(i, act)) return (true, i);
        }
        // Nearest deadline first: long jumps would time out every other project at once.
        uint256 best = type(uint256).max;
        uint256 bestIndex;
        for (uint256 i; i < n && _mix(seed) % 3 == 0; ++i) {
            (bool candidate, uint256 due) = _dueAt(i, act);
            if (candidate && due < best) (best, bestIndex) = (due, i);
        }
        if (best == type(uint256).max) return (false, 0);
        _passed(best);
        return (true, bestIndex);
    }

    /// @dev No project can take the requested action: take the next natural step of some project instead.
    function _natural(uint256 seed) internal {
        uint256 n = projs.length;
        if (n == 0) revert NoEffect();
        uint256 h = _mix(seed);
        // Mostly projects still in progress; the payouts of finished ones in the second pass.
        for (uint256 pass; pass < 2; ++pass) {
            for (uint256 k; k < n; ++k) {
                uint256 i = (h % n + k) % n;
                if (pass == 0 && !_live(i) && (h >> 200) % 4 != 0) continue;
                if (_step(i, h >> 8)) {
                    _count("fallback");
                    return;
                }
            }
        }
        revert NoEffect();
    }

    /// @dev Deadline-driven actions: is the project waiting on a deadline, and which one must have passed?
    function _dueAt(uint256 i, Act act) internal view returns (bool candidate, uint256 due) {
        Proj storage p = projs[i];
        MilestoneEscrow.ProjectState ps = p.e.projectState();
        if (act == Act.FundingRefund) {
            return (ps == MilestoneEscrow.ProjectState.Funding, gContributed[i] == p.goal ? p.ad : p.fd);
        }
        if (act == Act.Settle) {
            bytes32 openReview = coordinator.getProject(p.id).openReview;
            return (openReview != 0, coordinator.getReview(openReview).snapshot.deadline);
        }
        if (act == Act.EscrowTimeout && ps == MilestoneEscrow.ProjectState.Active) {
            MilestoneEscrow.Milestone memory m = p.e.getMilestone(p.e.currentMilestoneId());
            if (m.state == MilestoneEscrow.MilestoneState.InProgress) return (true, m.submissionDeadline);
            if (m.state == MilestoneEscrow.MilestoneState.Submitted) return (true, m.reviewDeadline);
            if (m.state == MilestoneEscrow.MilestoneState.Rejected) return (true, m.retryDeadline);
        }
    }

    function _live(uint256 i) internal view returns (bool) {
        MilestoneEscrow.ProjectState ps = projs[i].e.projectState();
        return ps == MilestoneEscrow.ProjectState.Funding || ps == MilestoneEscrow.ProjectState.Active;
    }

    function _legal(uint256 i, Act act) internal view returns (bool) {
        if (act == Act.FundingRefund || act == Act.Settle || act == Act.EscrowTimeout) {
            (bool candidate, uint256 due) = _dueAt(i, act);
            return candidate && block.timestamp > due;
        }
        Proj storage p = projs[i];
        MilestoneEscrow.ProjectState ps = p.e.projectState();
        if (act == Act.WithdrawCreator) return p.e.creatorWithdrawable() != 0;
        if (act == Act.ClaimRefund) {
            if (ps != MilestoneEscrow.ProjectState.Refundable) return false;
            for (uint256 k; k < contributors.length; ++k) {
                if (gContrib[i][contributors[k]] != 0 && !gClaimed[i][contributors[k]]) return true;
            }
            return false;
        }
        bool enrolled = coordinator.isEnrolledEscrow(address(p.e));
        if (ps == MilestoneEscrow.ProjectState.Funding) {
            if (act == Act.Enroll) return !enrolled;
            if (act == Act.Contribute) return enrolled && block.timestamp <= p.fd && gContributed[i] < p.goal;
            if (act == Act.Activate) return enrolled && block.timestamp <= p.ad && gContributed[i] == p.goal;
            return false;
        }
        ReviewCoordinator.Project memory cp = coordinator.getProject(p.id);
        if (act == Act.CloseProposal) return cp.openProposal != 0;
        if (act == Act.ClaimBudget) return cp.refundable != 0;
        if (ps != MilestoneEscrow.ProjectState.Active) {
            return act == Act.CloseBudget && !cp.closed && cp.openProposal == 0 && cp.openReview == 0;
        }
        MilestoneEscrow.Milestone memory m = p.e.getMilestone(p.e.currentMilestoneId());
        if (act == Act.Submit) {
            if (m.state == MilestoneEscrow.MilestoneState.InProgress) return block.timestamp <= m.submissionDeadline;
            return m.state == MilestoneEscrow.MilestoneState.Rejected && block.timestamp <= m.retryDeadline;
        }
        if (act == Act.Finalize) return m.state == MilestoneEscrow.MilestoneState.Approved;
        if (m.state != MilestoneEscrow.MilestoneState.Submitted) return false;
        if (act == Act.Propose) {
            return cp.openProposal == 0 && cp.openReview == 0 && block.timestamp + 24 hours <= m.reviewDeadline;
        }
        if (act == Act.Accept) {
            ReviewCoordinator.Proposal memory pr = coordinator.getProposal(p.id);
            return pr.open && block.timestamp <= pr.acceptBy && staking.isEligible(pr.proposedReviewer);
        }
        if (act == Act.Decide) {
            if (cp.openReview == 0) return false;
            ReviewCoordinator.Snapshot memory snap = coordinator.getReview(cp.openReview).snapshot;
            return snap.deadline == m.reviewDeadline && block.timestamp <= snap.deadline;
        }
        return false;
    }

    /// @dev Usually a reviewer with free stake; sometimes any reviewer (acceptance must then fail).
    function _eligibleReviewer(uint256 seed) internal view returns (address) {
        uint256 len = reviewers.length;
        uint256 offset = seed % len;
        if (_chaos(seed)) return reviewers[offset];
        for (uint256 k; k < len; ++k) {
            address r = reviewers[(offset + k) % len];
            if (staking.isEligible(r)) return r;
        }
        return reviewers[offset];
    }

    /// @dev Usually a contributor who has not claimed yet; one seed in CHAOS picks anyone (double or empty claim).
    function _refundActor(uint256 i, uint256 seed) internal view returns (address) {
        uint256 len = contributors.length;
        uint256 offset = seed % len;
        if (seed < len || _chaos(seed)) return contributors[offset];
        for (uint256 k; k < len; ++k) {
            address actor = contributors[(offset + k) % len];
            if (gContrib[i][actor] != 0 && !gClaimed[i][actor]) return actor;
        }
        return contributors[offset];
    }

    function _canRequestWithdraw(address r) internal view returns (bool) {
        return staking.pendingWithdrawal(r) == 0 && staking.availableStake(r) != 0;
    }

    function _mix(uint256 seed) internal pure returns (uint256) {
        return uint256(keccak256(abi.encode("mix", seed)));
    }

    function _chaos(uint256 seed) internal pure returns (bool) {
        return uint256(keccak256(abi.encode("chaos", seed))) % CHAOS == 0;
    }

    function _passed(uint256 deadline) internal {
        if (vm.getBlockTimestamp() <= deadline) vm.warp(deadline + 1);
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
    // Independent copies of the MilestoneEscrow and ReviewerStaking constants behind the numeric exit bounds.
    uint256 internal constant FUNDING_CAP = 90 days;
    uint256 internal constant WINDOW = 7 days;
    uint256 internal constant PROJECT_CAP = 730 days;
    uint256 internal constant BUFFER = 1 days;
    uint256 internal constant STAKE_DELAY = 48 hours;
    address internal constant ANYONE = address(0xE2E2);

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
        _warmStart();
        invariantTargets.push(address(handler));
    }

    /// @dev Five projects at different lifecycle stages, built only through the handler's own actions so that
    /// every ghost ledger is filled. Results are not asserted here (a mutant must fail in an invariant, not in
    /// setUp); test_WarmStartStages checks the stages. Reviewer 2 starts below MINIMUM_STAKE.
    function _warmStart() internal {
        handler.stake(0, 299e6);
        handler.stake(0, 299e6);
        handler.stake(1, 299e6);
        handler.stake(2, 98e6);
        uint256[5] memory milestones = [uint256(1), 2, 2, 2, 3];
        for (uint256 i; i < 5; ++i) {
            uint256 seed = uint256(keccak256(abi.encode("warm", i)));
            while (1 + ((seed >> 8) % 3) != milestones[i]) {
                seed = uint256(keccak256(abi.encode(seed)));
            }
            handler.createProject(seed);
        }
        // 0: created, not enrolled.
        // 1: enrolled, partly funded by one contributor.
        _warm(abi.encodeCall(IntegrationHandler.enroll, (1)));
        _warm(abi.encodeCall(IntegrationHandler.contribute, (1, 0, 1e6)));
        // 2: active, first evidence submitted, invitation open. 3 contributors.
        // 3: first milestone released, second one under review.
        // 4: first milestone released, second one rejected once.
        for (uint256 i = 2; i < 5; ++i) {
            _warm(abi.encodeCall(IntegrationHandler.enroll, (i)));
            _warm(abi.encodeCall(IntegrationHandler.contribute, (i, 0, 1e6)));
            _warm(abi.encodeCall(IntegrationHandler.contribute, (i, 1, 1e6)));
            _warm(abi.encodeCall(IntegrationHandler.contribute, (i, 2, 0)));
            _warm(abi.encodeCall(IntegrationHandler.activate, (i)));
        }
        _warmReview(4, true);
        _warm(abi.encodeCall(IntegrationHandler.finalize, (4)));
        _warmReview(4, false);
        _warmReview(3, true);
        _warm(abi.encodeCall(IntegrationHandler.finalize, (3)));
        _warm(abi.encodeCall(IntegrationHandler.submit, (3, 7)));
        _warm(abi.encodeCall(IntegrationHandler.propose, (3, 0)));
        _warm(abi.encodeCall(IntegrationHandler.accept, (3, 1)));
        _warm(abi.encodeCall(IntegrationHandler.submit, (2, 7)));
        _warm(abi.encodeCall(IntegrationHandler.propose, (2, 1)));
        handler.endWarmStart();
    }

    function _warmReview(uint256 i, bool approved) internal {
        _warm(abi.encodeCall(IntegrationHandler.submit, (i, 7)));
        _warm(abi.encodeCall(IntegrationHandler.propose, (i, 0)));
        _warm(abi.encodeCall(IntegrationHandler.accept, (i, 1)));
        _warm(abi.encodeCall(IntegrationHandler.decide, (i, approved)));
    }

    function _warm(bytes memory data) internal {
        (bool success,) = address(handler).call(data);
        success;
    }

    function test_WarmStartStages() public view {
        require(handler.projectCount() == 5, "WARM: project count");
        IntegrationHandler.Proj memory p = handler.project(0);
        require(!coordinator.isEnrolledEscrow(address(p.e)), "WARM: 0 not enrolled");
        p = handler.project(1);
        require(p.e.totalContributed() != 0 && p.e.totalContributed() < p.goal, "WARM: 1 partly funded");
        p = handler.project(2);
        require(coordinator.getProject(p.id).openProposal != 0, "WARM: 2 invitation open");
        require(handler.gContributorCount(2) == 3, "WARM: 2 has three contributors");
        p = handler.project(3);
        require(p.e.currentMilestoneId() == 1 && coordinator.getProject(p.id).openReview != 0, "WARM: 3 under review");
        p = handler.project(4);
        require(p.e.currentMilestoneId() == 1 && p.n == 3, "WARM: 4 second of three milestones");
        require(p.e.getMilestone(1).state == MilestoneEscrow.MilestoneState.Rejected, "WARM: 4 rejected once");
        require(!staking.isEligible(address(0xB3)), "WARM: reviewer 2 not eligible");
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
            uint256 t = hevm.getBlockTimestamp();
            if (t > (funded ? p.ad : p.fd)) require(_refundsAt(p.e, t), "I1: funding escrow has no exit");
            // With a number, whatever deadlines the escrow holds: T0 + 90 days, or T0 + 97 days when fully funded.
            uint256 latest = p.born + FUNDING_CAP + (funded ? WINDOW : 0);
            require(_refundsAt(p.e, _max(t, latest) + 1), "I1: no exit at the numeric bound");
        }
    }

    function _refundsAt(MilestoneEscrow e, uint256 when) internal returns (bool success) {
        uint256 snap = hevm.snapshotState();
        hevm.warp(when);
        hevm.prank(address(0xE1E1));
        (success,) = address(e).call(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
        hevm.revertToStateAndDelete(snap);
    }

    function _max(uint256 a, uint256 b) internal pure returns (uint256) {
        return a > b ? a : b;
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
            require(handler.gCreatorRecv(i) + e.creatorWithdrawable() == handler.gReleased(i), "I3: creator payout");
            _checkRefundShares(i);
        }
    }

    /// @dev Conservation alone cannot see money paid to the wrong person. A claimant receives the pro-rata share
    /// of what was not released, plus at most one unit of rounding dust per other contributor; others receive 0.
    function _checkRefundShares(uint256 i) internal view {
        address[] memory cs = handler.contributorList();
        uint256 total = handler.gContributed(i);
        uint256 pool = total - handler.gReleased(i);
        for (uint256 k; k < cs.length; ++k) {
            uint256 received = handler.gRefundRecv(i, cs[k]);
            if (!handler.gClaimed(i, cs[k])) {
                require(received == 0, "I3: refund without claim");
                continue;
            }
            require(total != 0, "I3: refund from an empty escrow");
            uint256 share = pool * handler.gContrib(i, cs[k]) / total;
            require(received >= share, "I3: refund below pro-rata share");
            require(received < share + handler.gContributorCount(i), "I3: refund above pro-rata share");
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
            require(
                e.getMilestone(0).submissionDeadline >= uint256(e.activationDeadline()) + BUFFER,
                "I5: D0 < activationDeadline + 1 day"
            );
            for (uint256 k = 1; k < p.n; ++k) {
                require(
                    uint256(e.getMilestone(k).submissionDeadline)
                        >= uint256(e.getMilestone(k - 1).submissionDeadline) + 2 * R + Y + BUFFER,
                    "I5: spacing"
                );
            }
            if (e.projectState() != MilestoneEscrow.ProjectState.Active) continue;
            uint256 mid = e.currentMilestoneId();
            if (mid + 1 >= p.n) continue;
            // The slowest path (second timeout and finalize not yet included) leaves 1 day - 1 second.
            uint256 next = uint256(p.dl[mid + 1]) - (BUFFER - 1);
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
            uint256 bal = token.balanceOf(address(handler.project(i).e));
            require(
                bal + handler.mCreatorPaid(i) + handler.mRefundPaid(i) == handler.gContributed(i),
                "LEDGER: escrow entitlement drift"
            );
            escrows += bal;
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
    /// @notice No project is stuck, with a number. From any state at time t, using only permissionless calls (plus
    /// each party's own claims) in the first permitted second, every project is terminal and all its mUSDC in the
    /// Escrow and the Coordinator is out by max(t, T0 + 730 days) + 2R + Y + 2 seconds; reviewer stake follows
    /// 48 hours later. Checked twice: creator passive from now on, and creator using every second available.
    /// Runs inside a snapshot, so the fuzzed state is untouched.
    function invariant_NoStuckProject_AllFundsCanExit() public {
        _drainAll(false);
        _drainAll(true);
    }

    /// @dev All projects share one clock: always take the earliest pending action of any of them.
    function _drainAll(bool slow) internal {
        uint256 snap = hevm.snapshotState();
        uint256 n = handler.projectCount();
        uint256 start = hevm.getBlockTimestamp();
        uint256 limit = start;
        IntegrationHandler.Proj[] memory ps = new IntegrationHandler.Proj[](n);
        Step[] memory steps = new Step[](n);
        for (uint256 i; i < n; ++i) {
            ps[i] = handler.project(i);
            limit = _max(limit, ps[i].born + PROJECT_CAP);
            if (slow) {
                hevm.prank(address(0xA1));
                token.approve(address(ps[i].e), type(uint256).max);
            }
            steps[i] = _next(ps[i], slow);
        }
        limit += 2 * R + Y + 2;
        for (uint256 left = 32 * n; n != 0; --left) {
            require(left != 0, "LIVE: project did not reach a terminal state");
            uint256 i;
            for (uint256 k = 1; k < n; ++k) {
                if (steps[k].due < steps[i].due) i = k;
            }
            if (steps[i].due == type(uint256).max) break;
            if (steps[i].due > hevm.getBlockTimestamp()) hevm.warp(steps[i].due);
            if (steps[i].target != address(0)) {
                _must(steps[i].from, steps[i].target, steps[i].data, steps[i].reason);
                steps[i] = _next(ps[i], slow);
            } else {
                _payOutProject(ps[i]);
                require(
                    hevm.getBlockTimestamp() <= _max(start, ps[i].born + PROJECT_CAP) + 2 * R + Y + 2,
                    "LIVE: project money out later than the bound"
                );
                steps[i].due = type(uint256).max;
            }
        }
        _payOutReviewers();
        require(hevm.getBlockTimestamp() <= limit + STAKE_DELAY, "LIVE: stake out later than the bound");
        address[] memory cs = handler.creatorList();
        for (uint256 k; k < cs.length; ++k) {
            if (staking.slashCredit(cs[k]) != 0) {
                _must(cs[k], address(staking), abi.encodeCall(ReviewerStaking.claimSlashCredit, ()), "LIVE: slash");
            }
        }
        for (uint256 i; i < n; ++i) {
            require(token.balanceOf(address(ps[i].e)) == 0, "LIVE: escrow not drained");
        }
        require(token.balanceOf(address(coordinator)) == 0, "LIVE: coordinator not drained");
        require(token.balanceOf(address(staking)) == 0, "LIVE: staking not drained");
        hevm.revertToStateAndDelete(snap);
    }

    function _payOutReviewers() internal {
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
    }

    function afterInvariant() public view {
        handler.logCoverage();
    }

    /// @dev Coverage evidence across many sequences. forge only shows afterInvariant logs for the last run,
    /// so this replays PROBE_RUNS pseudo-random sequences of PROBE_DEPTH calls (uniform over the same
    /// target selectors, like the invariant fuzzer), checks every invariant after each sequence, sums the
    /// handler's success counters across sequences and requires the coverage targets below.
    /// Each sequence runs in its own external call (fresh memory) and is rolled back afterwards.
    function test_LifecycleCoverageProbe() public {
        hevm.pauseGasMetering(); // 64 full sequences exceed the default per-test gas limit
        uint256 runs = 64;
        uint256 depth = 64;
        bytes32[] memory keys = handler.coverageKeys();
        uint256[] memory total = new uint256[](keys.length + 1);
        // setUp's warm start (5 projects and their history) is already in the counters: count only what a run adds.
        uint256[] memory base = new uint256[](keys.length + 1);
        for (uint256 k; k < keys.length; ++k) {
            base[k] = handler.ok(keys[k]);
        }
        base[keys.length] = handler.projectCount();
        uint256 totalReverts;
        for (uint256 run; run < runs; ++run) {
            (uint256[] memory counts, uint256 reverts) = this.probeRun(run, depth);
            totalReverts += reverts;
            for (uint256 k; k < counts.length; ++k) {
                total[k] += counts[k] - base[k];
            }
        }
        _probeLog("probe.runs", runs);
        _probeLog("probe.depth", depth);
        _probeLog("probe.reverts", totalReverts);
        _probeLog("projects", total[keys.length]);
        for (uint256 k; k < keys.length; ++k) {
            _probeLog(string(abi.encodePacked(keys[k])), total[k]);
        }
        // End-of-lifecycle paths: Owner targets for 64 x 64.
        _require(keys, total, "completed", 30);
        _require(keys, total, "withdrawCreator", 30);
        _require(keys, total, "reject", 30);
        _require(keys, total, "settleTimeout", 30);
        _require(keys, total, "escrowTimeout", 30);
        _require(keys, total, "claimRefund", 30);
        require(totalReverts * 100 < runs * depth * 40, "probe: 40% or more of the calls had no effect");
        // Several milestones, several contributors, and a refund after part of the funds was released.
        _require(keys, total, "multiMsCompleted", 1);
        _require(keys, total, "multiFunderDone", 1);
        _require(keys, total, "multiFunderRefund", 1);
        _require(keys, total, "partialRefund", 1);
        _require(keys, total, "coldCompleted", 1);
        bytes32[20] memory reached = [
            bytes32("create"),
            "badTermsRejected",
            "badD0Rejected",
            "badSpacingRejected",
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
            "expireOrCancel",
            "finalize",
            "claimSlash",
            "fundingCapRejected",
            "projectCapRejected",
            "atCapCreated"
        ];
        for (uint256 q; q < reached.length; ++q) {
            _require(keys, total, reached[q], 1);
        }
    }

    function _require(bytes32[] memory keys, uint256[] memory total, bytes32 key, uint256 minimum) internal pure {
        for (uint256 k; k < keys.length; ++k) {
            if (keys[k] != key) continue;
            require(total[k] >= minimum, string(abi.encodePacked("probe: below target: ", key)));
            return;
        }
        revert("probe: unknown key");
    }

    /// @dev One probe sequence; external so its memory is released. Not a fuzz target (not in targetContracts).
    function probeRun(uint256 run, uint256 depth) external returns (uint256[] memory counts, uint256 reverts) {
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
            if (!success) ++reverts;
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

    struct Step {
        uint256 due; // first second (permissionless calls) or last second (slow creator) it may run
        address from;
        address target; // zero: terminal, only payouts are left
        bytes data;
        string reason;
    }

    /// @dev The next transition of one project. Permissionless calls run in the first permitted second. With `slow`,
    /// the creator side also enrolls, completes the funding, activates, submits and resubmits, each in the last one.
    function _next(IntegrationHandler.Proj memory p, bool slow) internal view returns (Step memory s) {
        MilestoneEscrow e = p.e;
        (s.from, s.target) = (ANYONE, address(e));
        uint256 t = hevm.getBlockTimestamp();
        MilestoneEscrow.ProjectState state = e.projectState();
        if (state == MilestoneEscrow.ProjectState.Completed || state == MilestoneEscrow.ProjectState.Refundable) {
            s.target = address(0);
            return s;
        }
        if (state == MilestoneEscrow.ProjectState.Funding) {
            uint256 left = p.goal - e.totalContributed();
            uint256 fd = e.fundingDeadline();
            uint256 ad = e.activationDeadline();
            if (slow && left != 0 && t <= fd) {
                if (!coordinator.isEnrolledEscrow(address(e))) {
                    (s.from, s.target) = (p.creator, address(coordinator));
                    (s.data, s.reason) =
                    (abi.encodeCall(ReviewCoordinator.registerProject, (p.id)), "LIVE: slow enroll");
                    return s;
                }
                (s.due, s.from) = (fd, address(0xA1));
                (s.data, s.reason) = (abi.encodeCall(MilestoneEscrow.contribute, (left)), "LIVE: slow contribute");
            } else if (slow && left == 0 && t <= ad) {
                s.due = ad;
                (s.data, s.reason) = (abi.encodeCall(MilestoneEscrow.activateProject, ()), "LIVE: slow activate");
            } else {
                s.due = (left == 0 ? ad : fd) + 1;
                (s.data, s.reason) = (abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()), "LIVE: funding");
            }
            return s;
        }
        uint256 mid = e.currentMilestoneId();
        MilestoneEscrow.Milestone memory m = e.getMilestone(mid);
        s.data = abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (mid));
        if (m.state == MilestoneEscrow.MilestoneState.Approved) {
            (s.data, s.reason) = (abi.encodeCall(MilestoneEscrow.finalizeMilestone, (mid)), "LIVE: finalize");
        } else if (m.state == MilestoneEscrow.MilestoneState.Submitted) {
            (s.due, s.reason) = (uint256(m.reviewDeadline) + 1, "LIVE: t2");
            bytes32 open = coordinator.getProject(p.id).openReview;
            if (open != 0) {
                s.target = address(coordinator);
                (s.data, s.reason) = (abi.encodeCall(ReviewCoordinator.settleTimeout, (open)), "LIVE: st");
            }
        } else if (
            m.state == MilestoneEscrow.MilestoneState.InProgress || m.state == MilestoneEscrow.MilestoneState.Rejected
        ) {
            uint256 deadline =
                m.state == MilestoneEscrow.MilestoneState.InProgress ? m.submissionDeadline : m.retryDeadline;
            if (slow && t <= deadline) {
                (s.due, s.from, s.reason) = (deadline, p.creator, "LIVE: slow submit");
                s.data = abi.encodeCall(MilestoneEscrow.submitEvidence, (mid, keccak256("slow"), "ipfs://slow"));
            } else {
                (s.due, s.reason) = (deadline + 1, "LIVE: t0/t1");
            }
        } else {
            revert("LIVE: unexpected milestone state");
        }
    }

    /// @dev Terminal project: close its Coordinator budget and pay every party of this project.
    function _payOutProject(IntegrationHandler.Proj memory p) internal {
        MilestoneEscrow e = p.e;
        ReviewCoordinator.Project memory cp = coordinator.getProject(p.id);
        if (cp.exists) {
            if (cp.openProposal != 0) {
                _must(
                    ANYONE,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.expireProposal, (cp.openProposal)),
                    "LIVE: expire"
                );
            }
            if (cp.openReview != 0) {
                _after(coordinator.getReview(cp.openReview).snapshot.deadline);
                _must(
                    ANYONE,
                    address(coordinator),
                    abi.encodeCall(ReviewCoordinator.settleTimeout, (cp.openReview)),
                    "LIVE: reconcile"
                );
            }
            if (!coordinator.getProject(p.id).closed) {
                _must(
                    ANYONE,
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
