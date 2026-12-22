// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "./interfaces/IERC20.sol";
import {SafeTransferLib} from "./libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "./libraries/ReentrancyGuard.sol";

interface IEnrollmentCoordinator {
    function registry() external view returns (address);
    function token() external view returns (address);
    function isEnrolledEscrow(address escrow) external view returns (bool);
    function REVIEW_PERIOD() external view returns (uint256);
    function RETRY_PERIOD() external view returns (uint256);
}

/// @notice Phase 1 TrustLaunch escrow. One immutable contract represents one project.
contract MilestoneEscrow is ReentrancyGuard {
    using SafeTransferLib for IERC20;

    uint256 public constant MAX_EVIDENCE_URI_LENGTH = 256;
    /// @notice A fully funded escrow must be activated within this window after fundingDeadline.
    uint64 public constant ACTIVATION_WINDOW = 7 days;
    /// @notice Upper bounds checked at creation, for every kind of reviewer: they bound how long money can stay inside.
    uint64 public constant MAX_FUNDING_DURATION = 90 days;
    /// @notice The last milestone deadline may be at most this far from creation.
    uint64 public constant MAX_PROJECT_DURATION = 730 days;
    uint64 public constant MAX_REVIEW_PERIOD = 30 days;
    uint64 public constant MAX_RETRY_PERIOD = 30 days;
    /// @notice Slack for late transactions before each milestone deadline.
    uint64 public constant MILESTONE_BUFFER = 1 days;

    enum ProjectState {
        Funding,
        Active,
        Refundable,
        Completed
    }

    enum MilestoneState {
        Pending,
        InProgress,
        Submitted,
        Approved,
        Rejected,
        Released,
        Failed
    }

    enum RefundReason {
        FundingFailed,
        CreatorMissedDeadline,
        ReviewerRejectedTwice,
        ReviewerTimedOutTwice,
        CreatorMissedRetry,
        ActivationDeadlineMissed
    }

    struct MilestoneInput {
        uint256 allocation;
        uint64 submissionDeadline;
        bytes32 criteriaHash;
    }

    struct Milestone {
        uint256 allocation;
        uint64 submissionDeadline;
        uint64 reviewDeadline;
        uint64 retryDeadline;
        uint8 rejectionCount;
        bytes32 criteriaHash;
        bytes32 evidenceHash;
        string evidenceURI;
        MilestoneState state;
    }

    IERC20 public immutable fundingToken;
    address public immutable creator;
    address public immutable reviewer;
    /// @notice Zero for legacy reviewers; immutable registry binding for Coordinator reviewers.
    address public immutable enrollmentRegistry;
    uint256 public immutable fundingGoal;
    uint64 public immutable fundingDeadline;
    /// @notice fundingDeadline + ACTIVATION_WINDOW: last second activateProject may succeed.
    uint64 public immutable activationDeadline;
    uint64 public immutable reviewPeriod;
    uint64 public immutable retryPeriod;

    ProjectState public projectState;
    uint256 public currentMilestoneId;
    uint256 public totalContributed;
    uint256 public totalReleaseCredited;
    uint256 public creatorWithdrawable;
    uint256 public totalCreatorWithdrawn;
    uint256 public refundPool;
    uint256 public remainingRefundPool;
    uint256 public remainingRefundPrincipal;
    uint256 public totalRefunded;

    mapping(address => uint256) public contributions;
    mapping(address => bool) public refundClaimed;
    Milestone[] private milestones;

    error ZeroAddress();
    error InvalidRoleConfiguration();
    error InvalidCoordinatorBinding();
    error EnrollmentRequired();
    error UnsupportedCoordinatorTerms();
    error ActivationWindowClosed();
    error ActivationWindowOpen();
    error InvalidFundingConfiguration();
    error InvalidMilestoneConfiguration(uint256 milestoneId);
    error DeadlineSpacingTooShort(uint256 index, uint256 required, uint256 actual);
    error FundingDurationTooLong(uint256 latest, uint256 actual);
    error ProjectDurationTooLong(uint256 latest, uint256 actual);
    error ReviewPeriodTooLong(uint256 maximum, uint256 actual);
    error RetryPeriodTooLong(uint256 maximum, uint256 actual);
    error InvalidMilestoneId(uint256 milestoneId);
    error InvalidProjectState(ProjectState expected, ProjectState actual);
    error InvalidMilestoneState(uint256 milestoneId, MilestoneState actual);
    error FundingClosed();
    error FundingGoalNotReached();
    error FundingGoalExceeded();
    error ZeroAmountReceived();
    error Unauthorized();
    error DeadlineNotReached();
    error DeadlinePassed();
    error InvalidEvidence();
    error RetryUnavailable();
    error NothingToWithdraw();
    error NothingToRefund();
    error RefundAlreadyClaimed();

    event ContributionReceived(address indexed contributor, uint256 requestedAmount, uint256 receivedAmount);
    event ProjectActivated(uint256 fundedAmount, uint256 activatedAt);
    event EvidenceSubmitted(
        uint256 indexed milestoneId,
        uint8 indexed attempt,
        bytes32 evidenceHash,
        string evidenceURI,
        uint256 reviewDeadline
    );
    event MilestoneDecisionRecorded(uint256 indexed milestoneId, bool approved, uint8 rejectionCount);
    event MilestoneFinalized(uint256 indexed milestoneId, uint256 releaseCredit);
    event ProjectMadeRefundable(RefundReason indexed reason, uint256 refundPool);
    event CreatorWithdrawal(address indexed creator, uint256 amount);
    event RefundClaimed(address indexed contributor, uint256 principal, uint256 amount);

    constructor(
        IERC20 fundingToken_,
        address creator_,
        address reviewer_,
        uint256 fundingGoal_,
        uint64 fundingDeadline_,
        uint64 reviewPeriod_,
        uint64 retryPeriod_,
        MilestoneInput[] memory milestoneInputs
    ) {
        if (address(fundingToken_) == address(0) || creator_ == address(0) || reviewer_ == address(0)) {
            revert ZeroAddress();
        }
        if (creator_ == reviewer_) revert InvalidRoleConfiguration();
        if (
            fundingGoal_ == 0 || fundingGoal_ > type(uint128).max || fundingDeadline_ <= block.timestamp
                || fundingDeadline_ > type(uint64).max - ACTIVATION_WINDOW || reviewPeriod_ == 0 || retryPeriod_ == 0
        ) revert InvalidFundingConfiguration();
        if (milestoneInputs.length == 0) revert InvalidFundingConfiguration();
        if (fundingDeadline_ > block.timestamp + MAX_FUNDING_DURATION) {
            revert FundingDurationTooLong(block.timestamp + MAX_FUNDING_DURATION, fundingDeadline_);
        }
        if (reviewPeriod_ > MAX_REVIEW_PERIOD) revert ReviewPeriodTooLong(MAX_REVIEW_PERIOD, reviewPeriod_);
        if (retryPeriod_ > MAX_RETRY_PERIOD) revert RetryPeriodTooLong(MAX_RETRY_PERIOD, retryPeriod_);

        fundingToken = fundingToken_;
        creator = creator_;
        reviewer = reviewer_;
        // The canonical Coordinator exposes an immutable registry getter. Preserve
        // legacy EOAs and contracts without that API; never consult frontend config.
        address boundRegistry;
        if (reviewer_.code.length != 0) {
            (bool success, bytes memory result) =
                reviewer_.staticcall(abi.encodeCall(IEnrollmentCoordinator.registry, ()));
            if (success && result.length != 0) {
                if (result.length != 32) revert InvalidCoordinatorBinding();
                boundRegistry = abi.decode(result, (address));
                if (boundRegistry.code.length == 0 || boundRegistry != msg.sender) revert InvalidCoordinatorBinding();
                try IEnrollmentCoordinator(reviewer_).token() returns (address boundToken) {
                    if (boundToken != address(fundingToken_)) revert InvalidCoordinatorBinding();
                } catch {
                    revert InvalidCoordinatorBinding();
                }
                // G2-H1 case B: terms the Coordinator would refuse at registerProject are refused here.
                if (!_termsMatch(reviewer_, reviewPeriod_, retryPeriod_)) revert UnsupportedCoordinatorTerms();
            }
        }
        enrollmentRegistry = boundRegistry;
        fundingGoal = fundingGoal_;
        fundingDeadline = fundingDeadline_;
        uint64 activationDeadline_ = fundingDeadline_ + ACTIVATION_WINDOW;
        activationDeadline = activationDeadline_;
        reviewPeriod = reviewPeriod_;
        retryPeriod = retryPeriod_;

        uint256 totalAllocation;
        uint64 previousDeadline = activationDeadline_; // milestone 0 cannot start past its deadline
        for (uint256 i; i < milestoneInputs.length; ++i) {
            MilestoneInput memory input = milestoneInputs[i];
            if (
                input.allocation == 0 || input.criteriaHash == bytes32(0)
                    || input.submissionDeadline <= previousDeadline
            ) revert InvalidMilestoneConfiguration(i);
            // Milestone 0 starts at activation. Later ones start at the latest finalization of the previous
            // milestone: submit at its deadline, reviewer timeout, full retry, full second review.
            uint256 required = uint256(previousDeadline) + MILESTONE_BUFFER;
            if (i != 0) required += 2 * uint256(reviewPeriod_) + retryPeriod_;
            if (input.submissionDeadline < required) {
                revert DeadlineSpacingTooShort(i, required, input.submissionDeadline);
            }

            totalAllocation += input.allocation;
            previousDeadline = input.submissionDeadline;
            milestones.push(
                Milestone({
                    allocation: input.allocation,
                    submissionDeadline: input.submissionDeadline,
                    reviewDeadline: 0,
                    retryDeadline: 0,
                    rejectionCount: 0,
                    criteriaHash: input.criteriaHash,
                    evidenceHash: bytes32(0),
                    evidenceURI: "",
                    state: MilestoneState.Pending
                })
            );
        }
        // previousDeadline is now the last milestone deadline.
        if (previousDeadline > block.timestamp + MAX_PROJECT_DURATION) {
            revert ProjectDurationTooLong(block.timestamp + MAX_PROJECT_DURATION, previousDeadline);
        }
        if (totalAllocation != fundingGoal_) revert InvalidFundingConfiguration();
    }

    function milestoneCount() external view returns (uint256) {
        return milestones.length;
    }

    function getMilestone(uint256 milestoneId) external view returns (Milestone memory) {
        if (milestoneId >= milestones.length) revert InvalidMilestoneId(milestoneId);
        return milestones[milestoneId];
    }

    function contribute(uint256 requestedAmount) external nonReentrant {
        _requireProjectState(ProjectState.Funding);
        if (block.timestamp > fundingDeadline) revert FundingClosed();
        if (totalContributed == fundingGoal) revert FundingGoalExceeded();
        if (requestedAmount == 0) revert ZeroAmountReceived();
        if (enrollmentRegistry != address(0)) _requireEnrolled(); // G2-H1 case A: no funds before enrollment

        uint256 balanceBefore = fundingToken.safeBalanceOf(address(this));
        fundingToken.safeTransferFrom(msg.sender, address(this), requestedAmount);
        uint256 balanceAfter = fundingToken.safeBalanceOf(address(this));
        uint256 received = balanceAfter - balanceBefore;

        if (received == 0) revert ZeroAmountReceived();
        if (totalContributed + received > fundingGoal) revert FundingGoalExceeded();

        contributions[msg.sender] += received;
        totalContributed += received;
        emit ContributionReceived(msg.sender, requestedAmount, received);
    }

    function activateProject() external {
        _requireProjectState(ProjectState.Funding);
        if (block.timestamp > activationDeadline) revert ActivationWindowClosed();
        if (totalContributed != fundingGoal) revert FundingGoalNotReached();
        if (enrollmentRegistry != address(0)) _requireEnrolled();

        projectState = ProjectState.Active;
        milestones[0].state = MilestoneState.InProgress;
        emit ProjectActivated(totalContributed, block.timestamp);
    }

    function triggerFundingRefund() external {
        _requireProjectState(ProjectState.Funding);
        if (block.timestamp <= fundingDeadline) revert DeadlineNotReached();
        RefundReason reason = RefundReason.FundingFailed;
        if (totalContributed == fundingGoal) {
            // Disjoint from activateProject: at activationDeadline only activation, after it only refund.
            if (block.timestamp <= activationDeadline) revert ActivationWindowOpen();
            reason = RefundReason.ActivationDeadlineMissed;
        }
        _enterRefundable(reason);
    }

    function submitEvidence(uint256 milestoneId, bytes32 evidenceHash, string calldata evidenceURI) external {
        if (msg.sender != creator) revert Unauthorized();
        _requireCurrentActiveMilestone(milestoneId);
        if (
            evidenceHash == bytes32(0) || bytes(evidenceURI).length == 0
                || bytes(evidenceURI).length > MAX_EVIDENCE_URI_LENGTH
        ) {
            revert InvalidEvidence();
        }

        Milestone storage milestone = milestones[milestoneId];
        if (milestone.state == MilestoneState.InProgress) {
            if (block.timestamp > milestone.submissionDeadline) revert DeadlinePassed();
        } else if (milestone.state == MilestoneState.Rejected) {
            if (milestone.rejectionCount != 1 || block.timestamp > milestone.retryDeadline) revert RetryUnavailable();
        } else {
            revert InvalidMilestoneState(milestoneId, milestone.state);
        }

        milestone.evidenceHash = evidenceHash;
        milestone.evidenceURI = evidenceURI;
        milestone.reviewDeadline = uint64(block.timestamp + reviewPeriod);
        milestone.retryDeadline = 0;
        milestone.state = MilestoneState.Submitted;

        emit EvidenceSubmitted(
            milestoneId, milestone.rejectionCount + 1, evidenceHash, evidenceURI, milestone.reviewDeadline
        );
    }

    function approveMilestone(uint256 milestoneId) external {
        if (msg.sender != reviewer) revert Unauthorized();
        _requireCurrentActiveMilestone(milestoneId);
        Milestone storage milestone = milestones[milestoneId];
        if (milestone.state != MilestoneState.Submitted) revert InvalidMilestoneState(milestoneId, milestone.state);
        if (block.timestamp > milestone.reviewDeadline) revert DeadlinePassed();

        milestone.state = MilestoneState.Approved;
        emit MilestoneDecisionRecorded(milestoneId, true, milestone.rejectionCount);
    }

    function rejectMilestone(uint256 milestoneId) external {
        if (msg.sender != reviewer) revert Unauthorized();
        _requireCurrentActiveMilestone(milestoneId);
        Milestone storage milestone = milestones[milestoneId];
        if (milestone.state != MilestoneState.Submitted) revert InvalidMilestoneState(milestoneId, milestone.state);
        if (block.timestamp > milestone.reviewDeadline) revert DeadlinePassed();

        _recordRejection(milestoneId, RefundReason.ReviewerRejectedTwice);
    }

    function processMilestoneTimeout(uint256 milestoneId) external {
        _requireCurrentActiveMilestone(milestoneId);
        Milestone storage milestone = milestones[milestoneId];

        if (milestone.state == MilestoneState.InProgress) {
            if (block.timestamp <= milestone.submissionDeadline) revert DeadlineNotReached();
            milestone.state = MilestoneState.Failed;
            _enterRefundable(RefundReason.CreatorMissedDeadline);
            return;
        }

        if (milestone.state == MilestoneState.Submitted) {
            if (block.timestamp <= milestone.reviewDeadline) revert DeadlineNotReached();
            _recordRejection(milestoneId, RefundReason.ReviewerTimedOutTwice);
            return;
        }

        if (milestone.state == MilestoneState.Rejected) {
            if (block.timestamp <= milestone.retryDeadline) revert DeadlineNotReached();
            milestone.state = MilestoneState.Failed;
            _enterRefundable(RefundReason.CreatorMissedRetry);
            return;
        }

        revert InvalidMilestoneState(milestoneId, milestone.state);
    }

    function finalizeMilestone(uint256 milestoneId) external {
        _requireCurrentActiveMilestone(milestoneId);
        Milestone storage milestone = milestones[milestoneId];
        if (milestone.state != MilestoneState.Approved) revert InvalidMilestoneState(milestoneId, milestone.state);

        milestone.state = MilestoneState.Released;
        totalReleaseCredited += milestone.allocation;
        creatorWithdrawable += milestone.allocation;
        emit MilestoneFinalized(milestoneId, milestone.allocation);

        if (milestoneId + 1 == milestones.length) {
            projectState = ProjectState.Completed;
        } else {
            currentMilestoneId = milestoneId + 1;
            milestones[currentMilestoneId].state = MilestoneState.InProgress;
        }
    }

    function withdrawReleasedFunds() external nonReentrant {
        if (msg.sender != creator) revert Unauthorized();
        uint256 amount = creatorWithdrawable;
        if (amount == 0) revert NothingToWithdraw();

        creatorWithdrawable = 0;
        totalCreatorWithdrawn += amount;
        fundingToken.safeTransfer(creator, amount);
        emit CreatorWithdrawal(creator, amount);
    }

    function claimRefund() external nonReentrant {
        _requireProjectState(ProjectState.Refundable);
        if (refundClaimed[msg.sender]) revert RefundAlreadyClaimed();
        uint256 principal = contributions[msg.sender];
        if (principal == 0) revert NothingToRefund();

        uint256 amount;
        if (principal == remainingRefundPrincipal) {
            amount = remainingRefundPool;
        } else {
            amount = (remainingRefundPool * principal) / remainingRefundPrincipal;
        }

        refundClaimed[msg.sender] = true;
        remainingRefundPrincipal -= principal;
        remainingRefundPool -= amount;
        totalRefunded += amount;
        fundingToken.safeTransfer(msg.sender, amount);
        emit RefundClaimed(msg.sender, principal, amount);
    }

    function _recordRejection(uint256 milestoneId, RefundReason terminalReason) internal {
        Milestone storage milestone = milestones[milestoneId];
        unchecked {
            ++milestone.rejectionCount;
        }
        emit MilestoneDecisionRecorded(milestoneId, false, milestone.rejectionCount);

        if (milestone.rejectionCount == 1) {
            milestone.state = MilestoneState.Rejected;
            milestone.retryDeadline = uint64(block.timestamp + retryPeriod);
        } else {
            milestone.state = MilestoneState.Failed;
            _enterRefundable(terminalReason);
        }
    }

    function _enterRefundable(RefundReason reason) internal {
        projectState = ProjectState.Refundable;
        refundPool = totalContributed - totalReleaseCredited;
        remainingRefundPool = refundPool;
        remainingRefundPrincipal = totalContributed;
        emit ProjectMadeRefundable(reason, refundPool);
    }

    function _termsMatch(address coordinator, uint64 reviewPeriod_, uint64 retryPeriod_) private view returns (bool) {
        try IEnrollmentCoordinator(coordinator).REVIEW_PERIOD() returns (uint256 review) {
            try IEnrollmentCoordinator(coordinator).RETRY_PERIOD() returns (uint256 retry) {
                return review == reviewPeriod_ && retry == retryPeriod_;
            } catch {
                return false;
            }
        } catch {
            return false;
        }
    }

    /// @dev STATICCALL through a view interface to the immutable Coordinator (`reviewer`).
    /// Missing/malformed APIs and failed reads fail closed. Enrollment is acknowledged
    /// only after the Coordinator completes its budget pull.
    function _requireEnrolled() internal view {
        try IEnrollmentCoordinator(reviewer).isEnrolledEscrow(address(this)) returns (bool enrolled) {
            if (!enrolled) revert EnrollmentRequired();
        } catch {
            revert EnrollmentRequired();
        }
    }

    function _requireProjectState(ProjectState expected) internal view {
        if (projectState != expected) revert InvalidProjectState(expected, projectState);
    }

    function _requireCurrentActiveMilestone(uint256 milestoneId) internal view {
        _requireProjectState(ProjectState.Active);
        if (milestoneId >= milestones.length) revert InvalidMilestoneId(milestoneId);
        if (milestoneId != currentMilestoneId) {
            revert InvalidMilestoneState(milestoneId, milestones[milestoneId].state);
        }
    }
}
