// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "base/interfaces/IERC20.sol";
import {ReviewerStaking} from "base/ReviewerStaking.sol";
import {SafeTransferLib} from "base/libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "base/libraries/ReentrancyGuard.sol";
import {ChallengeEscrow} from "./ChallengeEscrow.sol";
import {ChallengeFactory} from "./ChallengeFactory.sol";

/// @notice Isolated Phase4 candidate. No administrator, upgrade or old-project enrollment.
contract ChallengeCoordinator is ReentrancyGuard {
    using SafeTransferLib for IERC20;
    uint256 public constant REWARD = 10e6;
    uint64 public constant MIN_REVIEW_TIME = 1 days;
    enum Status { Absent, Proposed, Accepted, Provisional, Challenged, Finalized, TimedOut, Cancelled, Resolved }
    enum FallbackRule { Uphold, Reject }
    struct Project {
        ChallengeEscrow escrow; address creator; uint256 budget; uint256 requiredBudget;
        bytes32 openReview; bool funded; bool closed;
    }
    struct Review {
        bytes32 projectId; address reviewer; uint256 milestone; uint8 attempt;
        bytes32 evidenceHash; bytes32 criteriaHash; uint256 reviewDeadline; uint256 acceptBy;
        uint256 challengeDeadline; uint256 primaryDeadline; uint256 backupDeadline;
        bool provisionalApproval; bytes32 rationaleHash; address challenger;
        bytes32 counterEvidenceHash; string counterEvidenceURI;
        uint8 primaryFor; uint8 primaryAgainst; uint8 backupFor; uint8 backupAgainst;
        bool resolutionApproval;
        Status status;
    }
    IERC20 public immutable token;
    ReviewerStaking public immutable staking;
    ChallengeFactory public immutable factory;
    uint256 public immutable challengeBond;
    uint64 public immutable challengePeriod;
    uint64 public immutable primaryPeriod;
    uint64 public immutable backupPeriod;
    FallbackRule public immutable fallbackRule;
    bytes32 public immutable policyHash;
    address[3] public primaryResolvers;
    address[3] public backupResolvers;
    mapping(bytes32 => Project) private projects;
    mapping(bytes32 => Review) private reviews;
    mapping(bytes32 => uint256) public proposalNonce;
    mapping(address => uint256) public credits;
    uint256 public totalBudget;
    uint256 public totalBonds;
    uint256 public totalCredits;

    error Invalid();
    error Unauthorized();
    error WrongState();
    error Deadline();
    error DuplicateVote();
    error TokenBehavior();
    event ProjectEnrolled(bytes32 indexed projectId, address indexed escrow, address indexed creator, bytes32 policyHash);
    event BudgetFunded(bytes32 indexed projectId, uint256 amount);
    event ReviewProposed(bytes32 indexed reviewId, bytes32 indexed projectId, address indexed reviewer, uint256 milestone, uint8 attempt, bytes32 evidenceHash, bytes32 criteriaHash, uint256 reviewDeadline, uint256 acceptBy);
    event ProposalClosed(bytes32 indexed reviewId);
    event ReviewAccepted(bytes32 indexed reviewId, address indexed reviewer);
    event DecisionProposed(bytes32 indexed reviewId, bool approved, bytes32 rationaleHash, uint256 challengeDeadline);
    event ChallengeOpened(bytes32 indexed reviewId, address indexed challenger, bytes32 evidenceHash, string uri, uint256 bond, uint256 primaryDeadline, uint256 backupDeadline);
    event ResolverVoted(bytes32 indexed reviewId, address indexed resolver, uint8 tier, bool approved);
    event ChallengeResolved(bytes32 indexed reviewId, bool approved);
    event ReviewFinalized(bytes32 indexed reviewId, bytes32 indexed projectId, address indexed reviewer, bool approved, bool challenged, bool overturned, bool timedOut, bool fallbackUsed, uint256 reward, uint256 slash);
    event CreditAdded(address indexed beneficiary, uint256 amount, bytes32 indexed reviewId);
    event CreditClaimed(address indexed beneficiary, uint256 amount);
    event BudgetClosed(bytes32 indexed projectId, uint256 amount);
    event UnassignedReviewTimedOut(bytes32 indexed projectId, uint256 milestone, uint8 attempt);

    constructor(IERC20 token_, uint256 bond_, uint64 challengePeriod_, uint64 primaryPeriod_,
        uint64 backupPeriod_, FallbackRule fallback_, address[3] memory primary_, address[3] memory backup_) {
        if (bond_ == 0 || challengePeriod_ == 0 || primaryPeriod_ == 0 || backupPeriod_ == 0) revert Invalid();
        for (uint256 i; i < 6; ++i) {
            address a = i < 3 ? primary_[i] : backup_[i-3];
            if (a == address(0) || a == address(this) || a == address(token_)) revert Invalid();
            for (uint256 j; j < i; ++j) {
                address b = j < 3 ? primary_[j] : backup_[j-3]; if (a == b) revert Invalid();
            }
        }
        token = token_; challengeBond = bond_; challengePeriod = challengePeriod_;
        primaryPeriod = primaryPeriod_; backupPeriod = backupPeriod_; fallbackRule = fallback_;
        primaryResolvers = primary_; backupResolvers = backup_;
        policyHash = keccak256(abi.encode("trustlaunch-phase4-candidate-v2",block.chainid,address(this),token_,bond_,
            challengePeriod_,primaryPeriod_,backupPeriod_,fallback_,primary_,backup_,
            REWARD,uint256(100e6),uint256(10e6)));
        staking = new ReviewerStaking(token_,address(this));
        factory = new ChallengeFactory(token_,address(this));
    }
    function project(bytes32 id) external view returns (Project memory) { return projects[id]; }
    function review(bytes32 id) external view returns (Review memory) { return reviews[id]; }
    function projectReady(bytes32 id) external view returns (bool) { return projects[id].funded && !projects[id].closed; }
    function enroll(bytes32 id, ChallengeEscrow escrow, address creator) external {
        if (msg.sender != address(factory)) revert Unauthorized();
        if (address(projects[id].escrow) != address(0) || address(escrow) == address(0)) revert Invalid();
        if (escrow.coordinator() != address(this) || escrow.creator() != creator || escrow.projectId() != id
            || address(escrow.token()) != address(token) || escrow.reviewPeriod() < MIN_REVIEW_TIME
            || _resolver(creator)) revert Invalid();
        projects[id] = Project(escrow,creator,0,escrow.milestoneCount()*2*REWARD,0,false,false);
        emit ProjectEnrolled(id,address(escrow),creator,policyHash);
    }
    function fundBudget(bytes32 id) external nonReentrant {
        Project storage p = projects[id];
        if (msg.sender != p.creator) revert Unauthorized();
        if (p.funded || p.closed || p.escrow.state() != ChallengeEscrow.State.Funding) revert WrongState();
        _pull(p.requiredBudget); p.funded = true; p.budget = p.requiredBudget; totalBudget += p.budget;
        emit BudgetFunded(id,p.budget);
    }
    function propose(bytes32 projectId, address reviewer) external nonReentrant returns (bytes32 id) {
        Project storage p = projects[projectId];
        if (msg.sender != p.creator) revert Unauthorized();
        if (!p.funded || p.closed || p.openReview != 0 || p.budget < REWARD
            || p.escrow.state() != ChallengeEscrow.State.Active) revert WrongState();
        if (reviewer == address(0) || reviewer == p.creator || reviewer == address(this) || reviewer == address(staking)
            || reviewer == address(p.escrow) || p.escrow.contributions(reviewer) != 0 || _resolver(reviewer)) revert Invalid();
        uint256 milestoneId = p.escrow.currentMilestone();
        ChallengeEscrow.Milestone memory m = p.escrow.milestone(milestoneId);
        if (m.state != ChallengeEscrow.MilestoneState.Submitted || block.timestamp + MIN_REVIEW_TIME > m.reviewDeadline) revert Deadline();
        id = keccak256(abi.encode(block.chainid,address(this),address(factory),projectId,address(p.escrow),milestoneId,m.rejections+1,proposalNonce[projectId]++));
        Review storage r = reviews[id];
        r.projectId = projectId; r.reviewer = reviewer; r.milestone = milestoneId; r.attempt = m.rejections+1;
        r.evidenceHash = m.evidenceHash; r.criteriaHash = m.criteriaHash; r.reviewDeadline = m.reviewDeadline;
        r.acceptBy = m.reviewDeadline - MIN_REVIEW_TIME; r.status = Status.Proposed; p.openReview = id;
        emit ReviewProposed(id,projectId,reviewer,milestoneId,r.attempt,r.evidenceHash,r.criteriaHash,r.reviewDeadline,r.acceptBy);
    }
    function closeProposal(bytes32 id) external nonReentrant {
        Review storage r = reviews[id]; Project storage p = projects[r.projectId];
        if (r.status != Status.Proposed) revert WrongState();
        if (msg.sender != p.creator && block.timestamp <= r.acceptBy && _matches(p,r)) revert Unauthorized();
        r.status = Status.Cancelled; p.openReview = 0; emit ProposalClosed(id);
    }
    function accept(bytes32 id) external nonReentrant {
        Review storage r = reviews[id]; Project storage p = projects[r.projectId];
        if (msg.sender != r.reviewer) revert Unauthorized();
        if (r.status != Status.Proposed || p.openReview != id || !_matches(p,r)) revert WrongState();
        if (block.timestamp > r.acceptBy) revert Deadline();
        // Recheck project-specific exclusions at consent, not only nomination.
        if (p.escrow.contributions(msg.sender) != 0 || _resolver(msg.sender)) revert Invalid();
        staking.lock(id,msg.sender,p.creator); r.status = Status.Accepted; emit ReviewAccepted(id,msg.sender);
    }
    function decide(bytes32 id, bool approved, bytes32 rationaleHash) external nonReentrant {
        Review storage r = reviews[id]; Project storage p = projects[r.projectId];
        if (msg.sender != r.reviewer) revert Unauthorized();
        if (r.status != Status.Accepted || !_matches(p,r)) revert WrongState();
        if (block.timestamp > r.reviewDeadline) revert Deadline();
        if (rationaleHash == 0) revert Invalid();
        r.status = Status.Provisional; r.provisionalApproval = approved; r.rationaleHash = rationaleHash;
        r.challengeDeadline = _after(block.timestamp,challengePeriod);
        p.escrow.hold(r.milestone);
        emit DecisionProposed(id,approved,rationaleHash,r.challengeDeadline);
    }
    function challenge(bytes32 id, bytes32 evidenceHash, string calldata uri) external nonReentrant {
        Review storage r = reviews[id];
        if (r.status != Status.Provisional) revert WrongState();
        if (block.timestamp > r.challengeDeadline) revert Deadline();
        if (msg.sender == r.reviewer || _resolver(msg.sender) || evidenceHash == 0 || bytes(uri).length == 0 || bytes(uri).length > 2048) revert Invalid();
        // All fixed clocks are checked before taking custody.
        r.primaryDeadline = _after(block.timestamp,primaryPeriod);
        r.backupDeadline = _after(r.primaryDeadline,backupPeriod);
        _pull(challengeBond); totalBonds += challengeBond;
        r.challenger = msg.sender; r.counterEvidenceHash = evidenceHash; r.counterEvidenceURI = uri;
        r.status = Status.Challenged;
        emit ChallengeOpened(id,msg.sender,evidenceHash,uri,challengeBond,r.primaryDeadline,r.backupDeadline);
    }
    function finalize(bytes32 id) external nonReentrant {
        Review storage r = reviews[id];
        if (r.status == Status.Provisional) {
            if (block.timestamp <= r.challengeDeadline) revert Deadline();
            _settle(id,r,r.provisionalApproval,false,false);
        } else if (r.status == Status.Challenged) {
            if (block.timestamp <= r.backupDeadline || block.timestamp <= r.challengeDeadline) revert Deadline();
            _settle(id,r,fallbackRule == FallbackRule.Uphold ? r.provisionalApproval : false,false,true);
        } else if (r.status == Status.Resolved) {
            if (block.timestamp <= r.challengeDeadline) revert Deadline();
            _settle(id,r,r.resolutionApproval,false,false);
        } else revert WrongState();
    }
    function vote(bytes32 id, bool approved) external nonReentrant {
        Review storage r = reviews[id];
        if (r.status != Status.Challenged) revert WrongState();
        uint8 tier = block.timestamp <= r.primaryDeadline ? 0 : 1;
        if (block.timestamp > r.backupDeadline) revert Deadline();
        address[3] memory members = tier == 0 ? primaryResolvers : backupResolvers;
        uint8 bit;
        for (uint8 i; i < 3; ++i) if (members[i] == msg.sender) bit = uint8(1) << i;
        if (bit == 0) revert Unauthorized();
        uint8 yes = tier == 0 ? r.primaryFor : r.backupFor;
        uint8 no = tier == 0 ? r.primaryAgainst : r.backupAgainst;
        if ((yes | no) & bit != 0) revert DuplicateVote();
        if (approved) yes |= bit; else no |= bit;
        if (tier == 0) { r.primaryFor = yes; r.primaryAgainst = no; }
        else { r.backupFor = yes; r.backupAgainst = no; }
        emit ResolverVoted(id,msg.sender,tier,approved);
        if (_quorum(approved ? yes : no)) {
            r.resolutionApproval = approved; r.status = Status.Resolved;
            emit ChallengeResolved(id,approved);
        }
    }
    function timeoutReview(bytes32 id) external nonReentrant {
        Review storage r = reviews[id];
        if (r.status != Status.Accepted || !_matches(projects[r.projectId],r)) revert WrongState();
        if (block.timestamp <= r.reviewDeadline) revert Deadline();
        _settle(id,r,false,true,false);
    }
    /// @notice Missing reviewer consent cannot strand submitted evidence or slash anyone.
    function timeoutUnassigned(bytes32 projectId) external nonReentrant {
        Project storage p = projects[projectId];
        if (!p.funded || p.closed || p.escrow.state() != ChallengeEscrow.State.Active) revert WrongState();
        uint256 mid = p.escrow.currentMilestone();
        ChallengeEscrow.Milestone memory m = p.escrow.milestone(mid);
        if (m.state != ChallengeEscrow.MilestoneState.Submitted) revert WrongState();
        if (block.timestamp <= m.reviewDeadline) revert Deadline();
        bytes32 pending = p.openReview;
        if (pending != 0) {
            if (reviews[pending].status != Status.Proposed) revert WrongState();
            reviews[pending].status = Status.Cancelled; p.openReview = 0; emit ProposalClosed(pending);
        }
        p.escrow.settle(mid,false); emit UnassignedReviewTimedOut(projectId,mid,m.rejections+1);
    }
    function closeBudget(bytes32 id) external nonReentrant {
        Project storage p = projects[id];
        if (!p.funded || p.closed || p.openReview != 0
            || (p.escrow.state() != ChallengeEscrow.State.Completed && p.escrow.state() != ChallengeEscrow.State.Refundable)) revert WrongState();
        p.closed = true; uint256 amount = p.budget; p.budget = 0; totalBudget -= amount;
        _credit(p.creator,amount,0); emit BudgetClosed(id,amount);
    }
    function claimCredit() external nonReentrant {
        uint256 amount = credits[msg.sender]; if (amount == 0) revert Invalid();
        credits[msg.sender] = 0; totalCredits -= amount;
        uint256 custody = token.safeBalanceOf(address(this)); uint256 recipient = token.safeBalanceOf(msg.sender);
        token.safeTransfer(msg.sender,amount);
        if (token.safeBalanceOf(address(this)) + amount != custody || token.safeBalanceOf(msg.sender) != recipient + amount) revert TokenBehavior();
        emit CreditClaimed(msg.sender,amount);
    }
    function _settle(bytes32 id, Review storage r, bool approved, bool timedOut, bool fallbackUsed) private {
        Project storage p = projects[r.projectId];
        if (!timedOut && block.timestamp <= r.challengeDeadline) revert Deadline();
        bool challenged = r.challenger != address(0);
        bool overturned = challenged && approved != r.provisionalApproval;
        r.status = timedOut ? Status.TimedOut : Status.Finalized; p.openReview = 0;
        p.escrow.settle(r.milestone,approved);
        // Only accepted-without-decision past its deadline selects the fixed objective slash.
        staking.settleLock(id,timedOut);
        if (!timedOut) { p.budget -= REWARD; totalBudget -= REWARD; _credit(r.reviewer,REWARD,id); }
        if (challenged) {
            totalBonds -= challengeBond; _credit(overturned ? r.challenger : r.reviewer,challengeBond,id);
        }
        emit ReviewFinalized(id,r.projectId,r.reviewer,approved,challenged,overturned,timedOut,fallbackUsed,timedOut ? 0 : REWARD,timedOut ? 10e6 : 0);
    }
    function _matches(Project storage p, Review storage r) private view returns (bool) {
        if (p.closed || p.escrow.state() != ChallengeEscrow.State.Active || p.escrow.currentMilestone() != r.milestone) return false;
        ChallengeEscrow.Milestone memory m = p.escrow.milestone(r.milestone);
        return m.state == ChallengeEscrow.MilestoneState.Submitted && m.rejections + 1 == r.attempt
            && m.evidenceHash == r.evidenceHash && m.criteriaHash == r.criteriaHash && m.reviewDeadline == r.reviewDeadline;
    }
    function _resolver(address account) private view returns (bool) {
        for (uint256 i; i < 3; ++i) if (primaryResolvers[i] == account || backupResolvers[i] == account) return true; return false;
    }
    function _quorum(uint8 mask) private pure returns (bool) { return mask == 3 || mask == 5 || mask == 6 || mask == 7; }
    function _after(uint256 start, uint64 period) private pure returns (uint256) { return start + uint256(period); }
    function _pull(uint256 amount) private {
        uint256 beforeBalance = token.safeBalanceOf(address(this)); uint256 senderBefore = token.safeBalanceOf(msg.sender);
        token.safeTransferFrom(msg.sender,address(this),amount);
        if (token.safeBalanceOf(address(this)) != beforeBalance + amount
            || token.safeBalanceOf(msg.sender) + amount != senderBefore) revert TokenBehavior();
    }
    function _credit(address beneficiary, uint256 amount, bytes32 id) private {
        credits[beneficiary] += amount; totalCredits += amount; emit CreditAdded(beneficiary,amount,id);
    }
}
