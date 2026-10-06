// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "./interfaces/IERC20.sol";
import {ProjectRegistry} from "./ProjectRegistry.sol";
import {MilestoneEscrow} from "./MilestoneEscrow.sol";
import {ReviewerStaking} from "./ReviewerStaking.sol";
import {SafeTransferLib} from "./libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "./libraries/ReentrancyGuard.sol";

/// @notice Immutable invitation/consent gateway for new Phase 3 learning projects.
contract ReviewCoordinator is ReentrancyGuard {
    using SafeTransferLib for IERC20;
    uint256 public constant REWARD_PER_REVIEW = 10e6;
    uint256 public constant ACCEPTANCE_TIMEOUT = 24 hours;
    uint256 public constant MINIMUM_REVIEW_TIME = 24 hours;
    uint256 public constant REVIEW_PERIOD = 48 hours;
    uint256 public constant RETRY_PERIOD = 48 hours;
    ProjectRegistry public immutable registry;
    IERC20 public immutable token;
    ReviewerStaking public immutable staking;
    bytes32 public immutable policyHash;

    enum ReviewState {
        Absent,
        Accepted,
        DecidedApprove,
        DecidedReject,
        TimedOut
    }
    enum ProposalCloseReason {
        Cancelled,
        Expired,
        Stale
    }

    struct Project {
        bool exists;
        bool closed;
        address creator;
        address escrow;
        uint256 available;
        uint256 reserved;
        uint256 refundable;
        bytes32 openProposal;
        bytes32 openReview;
    }

    struct Snapshot {
        bytes32 projectId;
        uint256 milestoneId;
        uint8 attempt;
        bytes32 evidenceHash;
        bytes32 criteriaHash;
        uint256 deadline;
    }

    struct Proposal {
        bool exists;
        bool open;
        bytes32 id;
        bytes32 reviewId;
        address proposedReviewer;
        uint256 nonce;
        uint256 acceptBy;
        Snapshot snapshot;
    }

    struct Review {
        ReviewState state;
        address assignedReviewer;
        Snapshot snapshot;
    }
    mapping(bytes32 => Project) private projects;
    mapping(address => bool) public isEnrolledEscrow;
    // Only the latest invitation per project is retained; history is in events.
    mapping(bytes32 => Proposal) private proposals;
    mapping(bytes32 => uint256) public proposalNonce;
    mapping(bytes32 => Review) private reviews;
    // Index only current invitations; entries are deleted at close or acceptance.
    mapping(bytes32 => bytes32) private proposalProject;
    mapping(address => uint256) public rewardCredit;
    uint256 public totalAvailable;
    uint256 public totalReserved;
    uint256 public totalRefundable;
    uint256 public totalRewardCredit;

    error Unauthorized(address caller);
    error InvalidBinding();
    error InvalidProject(bytes32 projectId);
    error InvalidEscrow(bytes32 projectId, address escrow);
    error InvalidReviewer(address reviewer);
    error AlreadyRegistered(bytes32 projectId);
    error EnrollmentTooLate(bytes32 projectId);
    error UnsupportedProjectTerms(bytes32 projectId);
    error NotAssignedReviewer(bytes32 reviewId, address caller);
    error NotProposedReviewer(bytes32 proposalId, address caller);
    error InvalidState(bytes32 id, uint256 state);
    error StaleProposal(bytes32 proposalId);
    error StaleSnapshot(bytes32 reviewId);
    error InsufficientReviewTime(uint256 deadline);
    error AssignmentExpired(uint256 acceptBy);
    error ReviewExpired(uint256 deadline);
    error DeadlineNotReached(uint256 deadline);
    error AlreadySettled(bytes32 reviewId);
    error DuplicateDecision(bytes32 reviewId);
    error InvalidRationaleHash();
    error InsufficientRewardBalance(uint256 required, uint256 actual);
    error OutstandingReview(bytes32 projectId);
    error ProjectNotTerminal(bytes32 projectId);
    error AlreadyClosed(bytes32 projectId);
    error NothingToClaim();
    error EscrowStateMismatch(bytes32 reviewId);
    error UnsupportedTokenBehavior();
    error TimestampOverflow();

    event ProjectRegistered(
        bytes32 indexed projectId, address indexed escrow, address indexed creator, uint256 budget, bytes32 policyHash
    );
    event ReviewProposed(
        bytes32 indexed proposalId,
        bytes32 indexed reviewId,
        address indexed proposedReviewer,
        bytes32 projectId,
        uint256 milestoneId,
        uint8 attempt,
        uint256 nonce,
        uint256 acceptBy,
        uint256 reviewDeadline,
        bytes32 evidenceHash,
        bytes32 criteriaHash
    );
    event ProposalClosed(bytes32 indexed proposalId, bytes32 indexed reviewId, ProposalCloseReason reason);
    event ReviewAccepted(
        bytes32 indexed reviewId,
        bytes32 indexed proposalId,
        address indexed assignedReviewer,
        bytes32 projectId,
        uint256 milestoneId,
        uint8 attempt,
        uint256 deadline
    );
    event DecisionForwarded(
        bytes32 indexed reviewId,
        address indexed assignedReviewer,
        address indexed escrow,
        bool approved,
        bytes32 rationaleHash
    );
    event ReviewSettled(
        bytes32 indexed reviewId,
        address indexed assignedReviewer,
        bytes32 indexed projectId,
        ReviewState outcome,
        uint256 rewardCredited,
        uint256 slashAmount,
        uint256 bondReleased
    );
    event RewardFunded(bytes32 indexed projectId, address indexed creator, uint256 amount);
    event RewardPaid(address indexed assignedReviewer, uint256 amount);
    event ProjectBudgetClosed(bytes32 indexed projectId, address indexed creator, uint256 refundableAmount);
    event RewardRefunded(bytes32 indexed projectId, address indexed creator, uint256 amount);

    constructor(ProjectRegistry registry_) {
        if (address(registry_).code.length == 0) revert InvalidBinding();
        registry = registry_;
        token = registry_.fundingToken();
        ReviewerStaking child = new ReviewerStaking(token, address(this));
        if (address(child.token()) != address(token) || child.coordinator() != address(this)) revert InvalidBinding();
        staking = child;
        policyHash = keccak256(
            bytes.concat(
                abi.encode(block.chainid, address(this), address(child), address(registry_), address(token)),
                abi.encode(
                    child.MINIMUM_STAKE(),
                    child.BOND_PER_REVIEW(),
                    REWARD_PER_REVIEW,
                    child.INACTIVITY_SLASH(),
                    child.WITHDRAWAL_DELAY()
                ),
                abi.encode(
                    ACCEPTANCE_TIMEOUT, MINIMUM_REVIEW_TIME, child.MAX_CONCURRENT_REVIEWS(), REVIEW_PERIOD, RETRY_PERIOD
                )
            )
        );
    }

    function getProject(bytes32 id) external view returns (Project memory) {
        return projects[id];
    }

    function getProposal(bytes32 projectId) external view returns (Proposal memory) {
        return proposals[projectId];
    }

    function getReview(bytes32 id) external view returns (Review memory) {
        return reviews[id];
    }

    function reviewIdFor(bytes32 projectId, uint256 milestoneId, uint8 attempt) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                block.chainid,
                address(this),
                address(registry),
                projectId,
                registry.getProject(projectId).escrow,
                milestoneId,
                attempt
            )
        );
    }

    function registerProject(bytes32 projectId) external nonReentrant {
        ProjectRegistry.Project memory identity = registry.getProject(projectId);
        if (msg.sender != identity.creator) revert Unauthorized(msg.sender);
        if (projects[projectId].exists) revert AlreadyRegistered(projectId);
        _epoch();
        MilestoneEscrow escrow = _identity(projectId, identity.creator, identity.escrow);
        if (escrow.projectState() != MilestoneEscrow.ProjectState.Funding) revert EnrollmentTooLate(projectId);
        MilestoneEscrow.Milestone memory first = escrow.getMilestone(0);
        if (
            escrow.currentMilestoneId() != 0 || first.state != MilestoneEscrow.MilestoneState.Pending
                || first.rejectionCount != 0
        ) revert EnrollmentTooLate(projectId);
        if (
            escrow.reviewPeriod() != REVIEW_PERIOD || escrow.retryPeriod() != RETRY_PERIOD
                || escrow.milestoneCount() == 0
        ) revert UnsupportedProjectTerms(projectId);
        uint256 budget = 2 * escrow.milestoneCount() * REWARD_PER_REVIEW;
        projects[projectId] =
            Project(true, false, identity.creator, identity.escrow, budget, 0, 0, bytes32(0), bytes32(0));
        totalAvailable += budget;
        uint256 beforeBalance = token.safeBalanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), budget);
        uint256 afterBalance = token.safeBalanceOf(address(this));
        if (afterBalance < beforeBalance || afterBalance - beforeBalance != budget) revert UnsupportedTokenBehavior();
        isEnrolledEscrow[identity.escrow] = true;
        emit RewardFunded(projectId, msg.sender, budget);
        emit ProjectRegistered(projectId, identity.escrow, identity.creator, budget, policyHash);
    }

    /// @notice An invitation checks identity/state/time only; stake and capacity are not reserved.
    function proposeReview(bytes32 projectId, uint256 milestoneId, address proposedReviewer)
        external
        nonReentrant
        returns (bytes32 proposalId)
    {
        Project storage project = _project(projectId);
        if (msg.sender != project.creator) revert Unauthorized(msg.sender);
        _reviewer(project, proposedReviewer);
        if (project.openProposal != 0 || project.openReview != 0) revert OutstandingReview(projectId);
        if (project.closed) revert AlreadyClosed(projectId);
        _epoch();
        MilestoneEscrow escrow = _identity(projectId, project.creator, project.escrow);
        MilestoneEscrow.Milestone memory milestone = escrow.getMilestone(milestoneId);
        Snapshot memory snap = Snapshot(
            projectId,
            milestoneId,
            milestone.rejectionCount + 1,
            milestone.evidenceHash,
            milestone.criteriaHash,
            milestone.reviewDeadline
        );
        if (!_matches(snap, escrow)) revert StaleSnapshot(bytes32(0));
        _window(snap.deadline);
        bytes32 reviewId = reviewIdFor(projectId, milestoneId, snap.attempt);
        if (reviews[reviewId].state != ReviewState.Absent) revert AlreadySettled(reviewId);
        if (project.available < REWARD_PER_REVIEW) {
            revert InsufficientRewardBalance(REWARD_PER_REVIEW, project.available);
        }
        uint256 nonce = ++proposalNonce[reviewId];
        proposalId = keccak256(abi.encode(block.chainid, address(this), reviewId, nonce));
        uint256 acceptBy = block.timestamp + ACCEPTANCE_TIMEOUT;
        uint256 latest = snap.deadline - MINIMUM_REVIEW_TIME;
        if (acceptBy > latest) acceptBy = latest;
        proposals[projectId] = Proposal(true, true, proposalId, reviewId, proposedReviewer, nonce, acceptBy, snap);
        project.openProposal = proposalId;
        proposalProject[proposalId] = projectId;
        project.available -= REWARD_PER_REVIEW;
        project.reserved += REWARD_PER_REVIEW;
        totalAvailable -= REWARD_PER_REVIEW;
        totalReserved += REWARD_PER_REVIEW;
        emit ReviewProposed(
            proposalId,
            reviewId,
            proposedReviewer,
            projectId,
            milestoneId,
            snap.attempt,
            nonce,
            acceptBy,
            snap.deadline,
            snap.evidenceHash,
            snap.criteriaHash
        );
    }

    function cancelProposal(bytes32 id) external nonReentrant {
        Proposal storage p = _proposal(id);
        Project storage project = projects[p.snapshot.projectId];
        if (msg.sender != project.creator) revert Unauthorized(msg.sender);
        _release(p, project, ProposalCloseReason.Cancelled);
    }

    function expireProposal(bytes32 id) external nonReentrant {
        Proposal storage p = _proposal(id);
        Project storage project = projects[p.snapshot.projectId];
        bool stale = !_matches(p.snapshot, _identity(p.snapshot.projectId, project.creator, project.escrow));
        if (!stale && block.timestamp <= p.acceptBy) revert DeadlineNotReached(p.acceptBy);
        _release(p, project, stale ? ProposalCloseReason.Stale : ProposalCloseReason.Expired);
    }

    function acceptReview(bytes32 id) external nonReentrant {
        Proposal storage p = _proposal(id);
        if (msg.sender != p.proposedReviewer) revert NotProposedReviewer(id, msg.sender);
        Project storage project = projects[p.snapshot.projectId];
        _reviewer(project, msg.sender);
        if (block.timestamp > p.acceptBy) revert AssignmentExpired(p.acceptBy);
        _epoch();
        _window(p.snapshot.deadline);
        if (!_matches(p.snapshot, _identity(p.snapshot.projectId, project.creator, project.escrow))) {
            revert StaleSnapshot(p.reviewId);
        }
        if (reviews[p.reviewId].state != ReviewState.Absent) revert AlreadySettled(p.reviewId);
        if (project.reserved != REWARD_PER_REVIEW) {
            revert InsufficientRewardBalance(REWARD_PER_REVIEW, project.reserved);
        }
        p.open = false;
        delete proposalProject[id];
        project.openProposal = 0;
        project.openReview = p.reviewId;
        reviews[p.reviewId] = Review(ReviewState.Accepted, msg.sender, p.snapshot);
        // Authoritative CURRENT stake, pending withdrawal and cap checks; failure rolls back consent.
        staking.lock(p.reviewId, msg.sender, project.creator);
        Snapshot memory s = p.snapshot;
        emit ReviewAccepted(p.reviewId, id, msg.sender, s.projectId, s.milestoneId, s.attempt, s.deadline);
    }

    function recordDecision(bytes32 id, bool approved, bytes32 rationaleHash) external nonReentrant {
        Review storage r = reviews[id];
        if (msg.sender != r.assignedReviewer) revert NotAssignedReviewer(id, msg.sender);
        if (r.state == ReviewState.DecidedApprove || r.state == ReviewState.DecidedReject) {
            revert DuplicateDecision(id);
        }
        _accepted(id, r);
        if (block.timestamp > r.snapshot.deadline) revert ReviewExpired(r.snapshot.deadline);
        if (rationaleHash == 0) revert InvalidRationaleHash();
        _epoch();
        Snapshot memory s = r.snapshot;
        Project storage p = projects[s.projectId];
        MilestoneEscrow e = _identity(s.projectId, p.creator, p.escrow);
        if (!_matches(s, e)) revert StaleSnapshot(id);
        r.state = approved ? ReviewState.DecidedApprove : ReviewState.DecidedReject;
        _clear(p, id);
        rewardCredit[msg.sender] += REWARD_PER_REVIEW;
        totalRewardCredit += REWARD_PER_REVIEW;
        if (approved) e.approveMilestone(s.milestoneId);
        else e.rejectMilestone(s.milestoneId);
        _post(id, s, e, approved);
        staking.settleLock(id, false);
        emit DecisionForwarded(id, msg.sender, address(e), approved, rationaleHash);
        emit ReviewSettled(id, msg.sender, s.projectId, r.state, REWARD_PER_REVIEW, 0, staking.BOND_PER_REVIEW());
    }

    function settleTimeout(bytes32 id) external nonReentrant {
        Review storage r = reviews[id];
        _accepted(id, r);
        if (block.timestamp <= r.snapshot.deadline) revert DeadlineNotReached(r.snapshot.deadline);
        _epoch();
        Snapshot memory s = r.snapshot;
        Project storage p = projects[s.projectId];
        MilestoneEscrow e = _identity(s.projectId, p.creator, p.escrow);
        if (_matches(s, e)) {
            e.processMilestoneTimeout(s.milestoneId);
            _post(id, s, e, false);
        } else {
            _reconciled(id, s, e);
        }
        r.state = ReviewState.TimedOut;
        _clear(p, id);
        p.available += REWARD_PER_REVIEW;
        totalAvailable += REWARD_PER_REVIEW;
        staking.settleLock(id, true);
        emit ReviewSettled(
            id,
            r.assignedReviewer,
            s.projectId,
            r.state,
            0,
            staking.INACTIVITY_SLASH(),
            staking.BOND_PER_REVIEW() - staking.INACTIVITY_SLASH()
        );
    }

    function claimRewards() external nonReentrant {
        uint256 amount = rewardCredit[msg.sender];
        if (amount == 0) revert NothingToClaim();
        delete rewardCredit[msg.sender];
        totalRewardCredit -= amount;
        _pay(msg.sender, amount);
        emit RewardPaid(msg.sender, amount);
    }

    function closeProjectBudget(bytes32 id) external nonReentrant {
        Project storage p = _project(id);
        if (p.closed) revert AlreadyClosed(id);
        if (p.openProposal != 0 || p.openReview != 0 || p.reserved != 0) revert OutstandingReview(id);
        MilestoneEscrow.ProjectState state = _identity(id, p.creator, p.escrow).projectState();
        if (state != MilestoneEscrow.ProjectState.Completed && state != MilestoneEscrow.ProjectState.Refundable) {
            revert ProjectNotTerminal(id);
        }
        uint256 amount = p.available;
        p.closed = true;
        p.available = 0;
        p.refundable = amount;
        totalAvailable -= amount;
        totalRefundable += amount;
        emit ProjectBudgetClosed(id, p.creator, amount);
    }

    function claimProjectRefund(bytes32 id) external nonReentrant {
        Project storage p = _project(id);
        if (msg.sender != p.creator) revert Unauthorized(msg.sender);
        uint256 amount = p.refundable;
        if (amount == 0) revert NothingToClaim();
        p.refundable = 0;
        totalRefundable -= amount;
        _pay(msg.sender, amount);
        emit RewardRefunded(id, msg.sender, amount);
    }

    function _project(bytes32 id) private view returns (Project storage p) {
        p = projects[id];
        if (!p.exists) revert InvalidProject(id);
    }

    function _proposal(bytes32 id) private view returns (Proposal storage p) {
        bytes32 projectId = proposalProject[id];
        p = proposals[projectId];
        if (!p.exists || !p.open || p.id != id || projects[projectId].openProposal != id) revert StaleProposal(id);
    }

    function _release(Proposal storage p, Project storage project, ProposalCloseReason reason) private {
        p.open = false;
        delete proposalProject[p.id];
        project.openProposal = 0;
        project.reserved -= REWARD_PER_REVIEW;
        project.available += REWARD_PER_REVIEW;
        totalReserved -= REWARD_PER_REVIEW;
        totalAvailable += REWARD_PER_REVIEW;
        emit ProposalClosed(p.id, p.reviewId, reason);
    }

    function _clear(Project storage p, bytes32 id) private {
        if (p.openReview != id || p.reserved != REWARD_PER_REVIEW) revert EscrowStateMismatch(id);
        p.openReview = 0;
        p.reserved -= REWARD_PER_REVIEW;
        totalReserved -= REWARD_PER_REVIEW;
    }

    function _accepted(bytes32 id, Review storage r) private view {
        if (r.state == ReviewState.Absent) revert InvalidState(id, uint256(r.state));
        if (r.state != ReviewState.Accepted) revert AlreadySettled(id);
    }

    function _reviewer(Project storage p, address reviewer) private view {
        if (
            reviewer == address(0) || reviewer == p.creator || reviewer == p.escrow || reviewer == address(this)
                || reviewer == address(staking)
        ) revert InvalidReviewer(reviewer);
    }

    function _identity(bytes32 id, address creator, address escrowAddress) private view returns (MilestoneEscrow e) {
        ProjectRegistry.Project memory identity = registry.getProject(id);
        e = MilestoneEscrow(escrowAddress);
        if (
            identity.creator != creator || identity.escrow != escrowAddress || escrowAddress.code.length == 0
                || registry.projectIdByEscrow(escrowAddress) != id
        ) revert InvalidEscrow(id, escrowAddress);
        if (e.creator() != creator || e.reviewer() != address(this) || address(e.fundingToken()) != address(token)) {
            revert InvalidEscrow(id, escrowAddress);
        }
    }

    function _epoch() private view {
        if (block.timestamp > type(uint64).max - REVIEW_PERIOD - RETRY_PERIOD) revert TimestampOverflow();
    }

    function _window(uint256 deadline) private view {
        if (deadline < block.timestamp || deadline - block.timestamp < MINIMUM_REVIEW_TIME) {
            revert InsufficientReviewTime(deadline);
        }
    }

    function _matches(Snapshot memory s, MilestoneEscrow e) private view returns (bool) {
        MilestoneEscrow.Milestone memory m = e.getMilestone(s.milestoneId);
        return e.projectState() == MilestoneEscrow.ProjectState.Active && e.currentMilestoneId() == s.milestoneId
            && m.state == MilestoneEscrow.MilestoneState.Submitted && s.attempt >= 1 && s.attempt <= 2
            && m.rejectionCount == s.attempt - 1 && m.evidenceHash == s.evidenceHash && m.criteriaHash == s.criteriaHash
            && m.reviewDeadline == s.deadline && s.deadline >= REVIEW_PERIOD
            && s.deadline - REVIEW_PERIOD <= block.timestamp;
    }

    function _post(bytes32 id, Snapshot memory s, MilestoneEscrow e, bool approved) private view {
        MilestoneEscrow.Milestone memory m = e.getMilestone(s.milestoneId);
        bool valid = m.evidenceHash == s.evidenceHash && m.criteriaHash == s.criteriaHash
            && m.reviewDeadline == s.deadline && e.currentMilestoneId() == s.milestoneId;
        if (approved) {
            valid = valid && m.state == MilestoneEscrow.MilestoneState.Approved && m.rejectionCount == s.attempt - 1
                && e.projectState() == MilestoneEscrow.ProjectState.Active;
        } else if (s.attempt == 1) {
            valid = valid && m.state == MilestoneEscrow.MilestoneState.Rejected && m.rejectionCount == 1
                && uint256(m.retryDeadline) == block.timestamp + RETRY_PERIOD
                && e.projectState() == MilestoneEscrow.ProjectState.Active;
        } else {
            valid = valid && m.state == MilestoneEscrow.MilestoneState.Failed && m.rejectionCount == 2
                && e.projectState() == MilestoneEscrow.ProjectState.Refundable;
        }
        if (!valid) revert EscrowStateMismatch(id);
    }

    function _reconciled(bytes32 id, Snapshot memory s, MilestoneEscrow e) private view {
        MilestoneEscrow.Milestone memory m = e.getMilestone(s.milestoneId);
        MilestoneEscrow.ProjectState ps = e.projectState();
        bool current = e.currentMilestoneId() == s.milestoneId;
        bool valid;
        if (m.criteriaHash != s.criteriaHash || m.rejectionCount < s.attempt || m.rejectionCount > 2) {
            revert EscrowStateMismatch(id);
        }
        if (s.attempt == 2) {
            valid = current && m.rejectionCount == 2 && m.state == MilestoneEscrow.MilestoneState.Failed
                && ps == MilestoneEscrow.ProjectState.Refundable;
        } else if (
            m.state == MilestoneEscrow.MilestoneState.Rejected || m.state == MilestoneEscrow.MilestoneState.Submitted
        ) {
            valid = current && m.rejectionCount == 1 && ps == MilestoneEscrow.ProjectState.Active;
        } else if (m.state == MilestoneEscrow.MilestoneState.Failed) {
            valid = current && ps == MilestoneEscrow.ProjectState.Refundable;
        } else if (
            m.state == MilestoneEscrow.MilestoneState.Approved || m.state == MilestoneEscrow.MilestoneState.Released
        ) {
            valid = m.rejectionCount == 1
                && reviews[reviewIdFor(s.projectId, s.milestoneId, 2)].state == ReviewState.DecidedApprove;
            if (m.state == MilestoneEscrow.MilestoneState.Approved) {
                valid = valid && current && ps == MilestoneEscrow.ProjectState.Active;
            } else {
                valid = valid
                    && ((ps == MilestoneEscrow.ProjectState.Active && e.currentMilestoneId() > s.milestoneId)
                        || (ps == MilestoneEscrow.ProjectState.Completed
                            && current
                            && s.milestoneId + 1 == e.milestoneCount()));
            }
        }
        if (!valid) revert EscrowStateMismatch(id);
    }

    function _pay(address recipient, uint256 amount) private {
        uint256 beforeCustody = token.safeBalanceOf(address(this));
        uint256 beforeRecipient = token.safeBalanceOf(recipient);
        token.safeTransfer(recipient, amount);
        uint256 afterCustody = token.safeBalanceOf(address(this));
        uint256 afterRecipient = token.safeBalanceOf(recipient);
        if (
            afterCustody > beforeCustody || beforeCustody - afterCustody != amount || afterRecipient < beforeRecipient
                || afterRecipient - beforeRecipient != amount
        ) revert UnsupportedTokenBehavior();
    }
}
