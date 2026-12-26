// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "base/interfaces/IERC20.sol";
import {SafeTransferLib} from "base/libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "base/libraries/ReentrancyGuard.sol";

interface IChallengeCoordinator {
    function projectReady(bytes32 projectId) external view returns (bool);
}

/// @notice New-project escrow only. Existing Phase3 projects never use this interface.
contract ChallengeEscrow is ReentrancyGuard {
    using SafeTransferLib for IERC20;
    enum State { Funding, Active, Refundable, Completed }
    enum MilestoneState { Pending, InProgress, Submitted, Provisional, Rejected, Released, Failed }
    struct Input { uint256 allocation; uint64 submissionDeadline; bytes32 criteriaHash; }
    struct Milestone {
        uint256 allocation;
        uint64 submissionDeadline;
        uint256 reviewDeadline;
        uint256 retryDeadline;
        uint8 rejections;
        bytes32 criteriaHash;
        bytes32 evidenceHash;
        string evidenceURI;
        MilestoneState state;
    }
    IERC20 public immutable token;
    address public immutable creator;
    address public immutable coordinator;
    bytes32 public immutable projectId;
    uint256 public immutable goal;
    uint64 public immutable fundingDeadline;
    uint64 public immutable reviewPeriod;
    uint64 public immutable retryPeriod;
    State public state;
    uint256 public currentMilestone;
    uint256 public totalContributed;
    uint256 public totalEarned;
    uint256 public creatorCredit;
    uint256 public totalWithdrawn;
    uint256 public refundPool;
    uint256 public totalRefunded;
    uint256 public remainingRefundPool;
    uint256 public remainingRefundPrincipal;
    mapping(address => uint256) public contributions;
    mapping(address => bool) public refundClaimed;
    Milestone[] private milestones;

    error Invalid();
    error Unauthorized();
    error WrongState();
    error Deadline();
    error TokenBehavior();
    event Funded(address indexed contributor, uint256 amount);
    event Activated();
    event EvidenceSubmitted(uint256 indexed milestone, uint8 attempt, bytes32 evidenceHash, string uri, uint256 deadline);
    event SettlementHeld(uint256 indexed milestone);
    event MilestoneSettled(uint256 indexed milestone, uint8 attempt, bool approved, uint256 creatorCredit);
    event Refundable(uint256 refundPool);
    event CreatorPaid(uint256 amount);
    event RefundPaid(address indexed contributor, uint256 amount);

    constructor(IERC20 token_, address coordinator_, address creator_, bytes32 id_, uint64 fundingDeadline_,
        uint64 reviewPeriod_, uint64 retryPeriod_, Input[] memory inputs) {
        if (address(token_).code.length == 0 || coordinator_ == address(0) || creator_ == address(0)
            || id_ == bytes32(0) || fundingDeadline_ <= block.timestamp || reviewPeriod_ == 0
            || retryPeriod_ == 0 || inputs.length == 0 || inputs.length > 32) revert Invalid();
        token = token_; coordinator = coordinator_; creator = creator_; projectId = id_;
        fundingDeadline = fundingDeadline_; reviewPeriod = reviewPeriod_; retryPeriod = retryPeriod_;
        uint256 sum;
        uint64 prior = fundingDeadline_;
        for (uint256 i; i < inputs.length; ++i) {
            Input memory m = inputs[i];
            if (m.allocation == 0 || m.criteriaHash == bytes32(0) || m.submissionDeadline <= prior) revert Invalid();
            prior = m.submissionDeadline; sum += m.allocation;
            milestones.push(Milestone(m.allocation,m.submissionDeadline,0,0,0,m.criteriaHash,0,"",MilestoneState.Pending));
        }
        // Bounds all refund products below 2^256 without rounding away the last claim.
        if (sum > type(uint128).max) revert Invalid();
        goal = sum;
    }
    modifier onlyCoordinator() { if (msg.sender != coordinator) revert Unauthorized(); _; }
    function milestoneCount() external view returns (uint256) { return milestones.length; }
    function milestone(uint256 id) external view returns (Milestone memory) { return milestones[id]; }
    function contribute(uint256 amount) external nonReentrant {
        if (state != State.Funding) revert WrongState();
        if (block.timestamp > fundingDeadline) revert Deadline();
        if (amount == 0 || totalContributed + amount > goal) revert Invalid();
        uint256 beforeBalance = token.safeBalanceOf(address(this));
        uint256 senderBefore = token.safeBalanceOf(msg.sender);
        token.safeTransferFrom(msg.sender,address(this),amount);
        if (token.safeBalanceOf(address(this)) != beforeBalance + amount
            || token.safeBalanceOf(msg.sender) + amount != senderBefore) revert TokenBehavior();
        contributions[msg.sender] += amount; totalContributed += amount;
        emit Funded(msg.sender,amount);
    }
    function activate() external {
        if (state != State.Funding || totalContributed != goal || !IChallengeCoordinator(coordinator).projectReady(projectId)) revert WrongState();
        state = State.Active; milestones[0].state = MilestoneState.InProgress; emit Activated();
    }
    function submitEvidence(uint256 id, bytes32 evidenceHash, string calldata uri) external {
        if (msg.sender != creator) revert Unauthorized();
        if (state != State.Active || id != currentMilestone) revert WrongState();
        if (evidenceHash == 0 || bytes(uri).length == 0 || bytes(uri).length > 2048) revert Invalid();
        Milestone storage m = milestones[id];
        if (m.state == MilestoneState.InProgress) {
            if (block.timestamp > m.submissionDeadline) revert Deadline();
        } else if (m.state == MilestoneState.Rejected && m.rejections == 1) {
            if (block.timestamp > m.retryDeadline) revert Deadline();
        } else revert WrongState();
        m.reviewDeadline = _after(reviewPeriod); m.retryDeadline = 0;
        m.evidenceHash = evidenceHash; m.evidenceURI = uri; m.state = MilestoneState.Submitted;
        emit EvidenceSubmitted(id,m.rejections + 1,evidenceHash,uri,m.reviewDeadline);
    }
    function hold(uint256 id) external onlyCoordinator {
        if (state != State.Active || id != currentMilestone || milestones[id].state != MilestoneState.Submitted) revert WrongState();
        milestones[id].state = MilestoneState.Provisional; emit SettlementHeld(id);
    }
    /// @dev Only the new Coordinator can settle a submitted/provisional review.
    function settle(uint256 id, bool approved) external onlyCoordinator {
        if (state != State.Active || id != currentMilestone) revert WrongState();
        Milestone storage m = milestones[id];
        if (m.state != MilestoneState.Submitted && m.state != MilestoneState.Provisional) revert WrongState();
        uint8 attempt = m.rejections + 1;
        if (approved) {
            m.state = MilestoneState.Released; totalEarned += m.allocation; creatorCredit += m.allocation;
            ++currentMilestone;
            if (currentMilestone == milestones.length) state = State.Completed;
            else milestones[currentMilestone].state = MilestoneState.InProgress;
        } else {
            ++m.rejections;
            if (m.rejections == 2) { m.state = MilestoneState.Failed; _refundable(); }
            else { m.state = MilestoneState.Rejected; m.retryDeadline = _after(retryPeriod); }
        }
        emit MilestoneSettled(id,attempt,approved,creatorCredit);
    }
    /// @notice Never bypasses a submitted or held provisional review.
    function timeoutUnsubmitted() external {
        if (state == State.Funding) {
            if (block.timestamp <= fundingDeadline || totalContributed == goal) revert Deadline();
        } else if (state == State.Active) {
            Milestone storage m = milestones[currentMilestone];
            if (m.state == MilestoneState.InProgress) {
                if (block.timestamp <= m.submissionDeadline) revert Deadline();
            } else if (m.state == MilestoneState.Rejected) {
                if (block.timestamp <= m.retryDeadline) revert Deadline();
            } else revert WrongState();
            m.state = MilestoneState.Failed;
        } else revert WrongState();
        _refundable();
    }
    function withdrawCreator() external nonReentrant {
        if (msg.sender != creator) revert Unauthorized();
        uint256 amount = creatorCredit;
        if (amount == 0) revert Invalid();
        creatorCredit = 0; totalWithdrawn += amount; _pay(creator,amount); emit CreatorPaid(amount);
    }
    function claimRefund() external nonReentrant {
        if (state != State.Refundable || refundClaimed[msg.sender] || contributions[msg.sender] == 0) revert WrongState();
        uint256 principal = contributions[msg.sender];
        uint256 amount = principal == remainingRefundPrincipal ? remainingRefundPool
            : principal * remainingRefundPool / remainingRefundPrincipal;
        remainingRefundPrincipal -= principal; remainingRefundPool -= amount;
        refundClaimed[msg.sender] = true; totalRefunded += amount; _pay(msg.sender,amount);
        emit RefundPaid(msg.sender,amount);
    }
    function _refundable() private {
        state = State.Refundable; refundPool = totalContributed - totalEarned;
        remainingRefundPool = refundPool; remainingRefundPrincipal = totalContributed;
        emit Refundable(refundPool);
    }
    function _after(uint64 period) private view returns (uint256) { return block.timestamp + uint256(period); }
    function _pay(address recipient, uint256 amount) private {
        uint256 beforeBalance = token.safeBalanceOf(address(this)); uint256 recipientBefore = token.safeBalanceOf(recipient);
        token.safeTransfer(recipient,amount);
        if (token.safeBalanceOf(address(this)) + amount != beforeBalance || token.safeBalanceOf(recipient) != recipientBefore + amount) revert TokenBehavior();
    }
}
