// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IMilestoneEscrow} from "./interfaces/IMilestoneEscrow.sol";

/// @title MilestoneEscrow
/// @notice Holds the contributions of one project. Money leaves only as a released milestone or as a refund.
/// @dev The escrow keeps its own clocks and never asks another contract for permission: finalize, expire,
/// withdraw and refund call nothing but the token. If every other contract and Chainlink broke, the money would
/// still come out by its deadlines. The Coordinator can only report events; no report shortens the 3 public days.
contract MilestoneEscrow is IMilestoneEscrow, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_GOAL = 500e6;
    uint256 public constant MIN_MILESTONE_AMOUNT = 100e6;
    uint256 public constant MAX_MILESTONES = 5;
    uint8 public constant MAX_STRIKES = 3;
    uint8 public constant MAX_ATTEMPTS = 4;
    uint64 public constant MAX_FUNDING_DURATION = 90 days;
    uint64 public constant MIN_WORK = 1 days;
    uint64 public constant MAX_TOTAL_WORK = 365 days;
    uint64 public constant CHALLENGE_WINDOW = 3 days;
    uint64 public constant RETRY_PERIOD = 7 days;
    uint64 public constant REVIEW_LIMIT = 20 days;
    uint64 public constant APPEAL_LIMIT = 10 days;

    address public immutable CREATOR;
    address public immutable COORDINATOR;
    IERC20 public immutable TOKEN;
    uint256 public immutable GOAL;
    uint64 public immutable FUNDING_DEADLINE;

    ProjectState public state;
    Stage public stage;
    bool public approved;
    uint8 public current;
    uint8 public attempt;
    uint8 public strikes;
    uint64 public workDeadline;
    uint64 public stageSince;
    uint64 public challengedAt;

    uint256 public raised;
    uint256 public creatorCredit;
    uint256 public refundPool;
    /// @dev Contributions that have not been refunded; the divisor that goes with refundPool.
    uint256 private _refundShares;
    uint256 private _released;

    Terms[] private _terms;
    mapping(address wallet => uint256) public contributionOf;
    mapping(uint256 milestone => mapping(uint256 attempt => Result)) public result;

    modifier onlyCoordinator() {
        if (msg.sender != COORDINATOR) revert Unauthorized();
        _;
    }

    constructor(
        address creator,
        address coordinator,
        IERC20 token,
        uint64 fundingDeadline,
        Terms[] memory projectTerms
    ) {
        if (fundingDeadline <= block.timestamp) revert BadTerms();
        if (fundingDeadline > block.timestamp + MAX_FUNDING_DURATION) revert BadTerms();
        CREATOR = creator;
        COORDINATOR = coordinator;
        TOKEN = token;
        FUNDING_DEADLINE = fundingDeadline;
        GOAL = _storeTerms(projectTerms);
    }

    // ------------------------------------------------------------------------------------------ contributors

    /// @inheritdoc IMilestoneEscrow
    function contribute(uint256 amount) external nonReentrant {
        if (state != ProjectState.Funding) revert WrongState();
        if (block.timestamp > FUNDING_DEADLINE) revert TooLate();
        if (msg.sender == CREATOR) revert Unauthorized();
        if (amount == 0) revert NothingToDo();

        uint256 missing = GOAL - raised;
        uint256 accepted = amount < missing ? amount : missing;
        contributionOf[msg.sender] += accepted;
        raised += accepted;
        emit Contributed(msg.sender, accepted);
        if (accepted == missing) {
            _setState(ProjectState.Active);
            workDeadline = _now() + _terms[0].workDuration;
        }

        uint256 before = TOKEN.balanceOf(address(this));
        TOKEN.safeTransferFrom(msg.sender, address(this), accepted);
        if (TOKEN.balanceOf(address(this)) != before + accepted) revert Inexact();
    }

    /// @inheritdoc IMilestoneEscrow
    function refund() external nonReentrant {
        if (state != ProjectState.Refundable) revert WrongState();
        uint256 share = contributionOf[msg.sender];
        if (share == 0) revert NothingToDo();

        // Pool and shares shrink together, so the last contributor's division is exact and leaves no dust.
        uint256 amount = refundPool * share / _refundShares;
        contributionOf[msg.sender] = 0;
        _refundShares -= share;
        refundPool -= amount;
        emit Refunded(msg.sender, amount);
        TOKEN.safeTransfer(msg.sender, amount);
    }

    // ----------------------------------------------------------------------------------------------- creator

    /// @inheritdoc IMilestoneEscrow
    function withdraw() external nonReentrant {
        if (msg.sender != CREATOR) revert Unauthorized();
        uint256 amount = creatorCredit;
        if (amount == 0) revert NothingToDo();

        creatorCredit = 0;
        emit Withdrawn(amount);
        TOKEN.safeTransfer(CREATOR, amount);
    }

    // ------------------------------------------------------------------------------------------- coordinator

    /// @inheritdoc IMilestoneEscrow
    function onSubmit() external onlyCoordinator {
        // Resubmitting over a rejection accepts it. This must come first: it can extend the work deadline, and it
        // can end the project, in which case the whole call reverts and finalize is the way out.
        if (stage == Stage.Held && !approved) _endAttempt(Result.Rejected);
        _requireActive(Stage.Working);
        if (block.timestamp > workDeadline) revert TooLate();

        ++attempt;
        approved = false;
        challengedAt = 0;
        stageSince = _now();
        _setStage(Stage.InReview);
    }

    /// @inheritdoc IMilestoneEscrow
    function onDecision(bool approve) external onlyCoordinator {
        _requireActive(Stage.InReview);
        if (block.timestamp > stageSince + REVIEW_LIMIT) revert TooLate();

        approved = approve;
        stageSince = _now();
        _setStage(Stage.Held);
    }

    /// @inheritdoc IMilestoneEscrow
    function onChallenge() external onlyCoordinator {
        _requireActive(Stage.Held);
        // An upheld approval is Held again with its old clock; it must not be challenged a second time.
        if (challengedAt != 0) revert WrongState();
        if (block.timestamp > stageSince + CHALLENGE_WINDOW) revert TooLate();

        challengedAt = _now();
        _setStage(Stage.Challenged);
    }

    /// @inheritdoc IMilestoneEscrow
    function onVerdict(bool upheld) external onlyCoordinator {
        _requireActive(Stage.Challenged);
        if (block.timestamp > challengedAt + APPEAL_LIMIT) revert TooLate();

        if (!approved) {
            // An overturned rejection only voids the attempt. Paying out here would skip the 3 public days.
            _endAttempt(upheld ? Result.Rejected : Result.RejectionOverturned);
        } else if (upheld) {
            // stageSince is untouched, so a quick verdict cannot shorten the public window.
            _setStage(Stage.Held);
        } else {
            _endAttempt(Result.ApprovalOverturned);
        }
    }

    /// @inheritdoc IMilestoneEscrow
    function onUndecided() external onlyCoordinator {
        if (stage != Stage.InReview && stage != Stage.Challenged) revert WrongState();
        _endAttempt(Result.Undecided);
    }

    // ------------------------------------------------------------------------------------------------ anyone

    /// @inheritdoc IMilestoneEscrow
    function finalize() external {
        _requireActive(Stage.Held);
        if (block.timestamp <= stageSince + CHALLENGE_WINDOW) revert TooEarly();
        if (approved) _releaseMilestone();
        else _endAttempt(Result.Rejected);
    }

    /// @inheritdoc IMilestoneEscrow
    function expire() external {
        if (state == ProjectState.Funding) {
            _requirePast(FUNDING_DEADLINE);
            _openRefunds();
            return;
        }
        if (state != ProjectState.Active || stage == Stage.Held) revert WrongState();
        if (stage == Stage.Working) {
            _requirePast(workDeadline);
            _openRefunds();
            return;
        }
        _requirePast(stage == Stage.InReview ? stageSince + REVIEW_LIMIT : challengedAt + APPEAL_LIMIT);
        _endAttempt(Result.Undecided);
    }

    // ------------------------------------------------------------------------------------------------- views

    /// @inheritdoc IMilestoneEscrow
    function terms(uint256 milestone) external view returns (Terms memory) {
        return _terms[milestone];
    }

    /// @inheritdoc IMilestoneEscrow
    function milestoneCount() external view returns (uint256) {
        return _terms.length;
    }

    // --------------------------------------------------------------------------------------------- internals

    /// @dev Check and store the terms; returns their total, which is the funding goal.
    function _storeTerms(Terms[] memory projectTerms) private returns (uint256 goal) {
        uint256 count = projectTerms.length;
        if (count == 0 || count > MAX_MILESTONES) revert BadTerms();
        uint256 totalWork;
        for (uint256 i; i < count; ++i) {
            Terms memory item = projectTerms[i];
            if (item.amount < MIN_MILESTONE_AMOUNT || item.workDuration < MIN_WORK) revert BadTerms();
            goal += item.amount;
            totalWork += item.workDuration;
            _terms.push(item);
        }
        if (goal > MAX_GOAL || totalWork > MAX_TOTAL_WORK) revert BadTerms();
    }

    /// @dev The only place where creatorCredit grows. finalize is its only caller.
    function _releaseMilestone() private {
        uint256 amount = _terms[current].amount;
        result[current][attempt] = Result.Released;
        emit AttemptEnded(current, attempt, Result.Released);
        creatorCredit += amount;
        _released += amount;

        if (uint256(current) + 1 == _terms.length) {
            stage = Stage.Working;
            _setState(ProjectState.Completed);
            return;
        }
        ++current;
        // A hard milestone must not use up the attempts of the next one.
        attempt = 0;
        strikes = 0;
        workDeadline = _now() + _terms[current].workDuration;
        _setStage(Stage.Working);
    }

    /// @dev Close the open attempt without a payout, then either allow another one or give the money back.
    function _endAttempt(Result r) private {
        result[current][attempt] = r;
        emit AttemptEnded(current, attempt, r);
        // Strikes count only failures of the work itself, so silence or a broken draw cannot sink a project early.
        if (r == Result.Rejected || r == Result.ApprovalOverturned) ++strikes;

        if (strikes == MAX_STRIKES || attempt == MAX_ATTEMPTS) {
            _openRefunds();
            return;
        }
        uint64 retryDeadline = _now() + RETRY_PERIOD;
        if (retryDeadline > workDeadline) workDeadline = retryDeadline;
        _setStage(Stage.Working);
    }

    function _openRefunds() private {
        stage = Stage.Working;
        refundPool = raised - _released;
        _refundShares = raised;
        _setState(ProjectState.Refundable);
    }

    function _setState(ProjectState next) private {
        state = next;
        emit StateChanged(next);
    }

    function _setStage(Stage next) private {
        stage = next;
        emit StageChanged(current, attempt, next);
    }

    /// @dev Outside Active the stage is always Working, so callers testing another stage need no state check.
    function _requireActive(Stage expected) private view {
        if (state != ProjectState.Active || stage != expected) revert WrongState();
    }

    function _requirePast(uint64 deadline) private view {
        if (block.timestamp <= deadline) revert TooEarly();
    }

    function _now() private view returns (uint64) {
        return uint64(block.timestamp);
    }
}
