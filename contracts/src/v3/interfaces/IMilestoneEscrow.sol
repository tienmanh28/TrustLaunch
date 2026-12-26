// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @notice Holds the money of one project and releases it milestone by milestone, or gives it back.
interface IMilestoneEscrow {
    enum ProjectState {
        Funding,
        Active,
        Refundable,
        Completed
    }

    /// @notice Working: no submission is open. InReview: waiting for a decision. Held: decided, inside or past the
    /// public challenge window. Challenged: waiting for a verdict. Meaningful only while the project is Active.
    enum Stage {
        Working,
        InReview,
        Held,
        Challenged
    }

    enum Result {
        None,
        Released,
        Rejected,
        ApprovalOverturned,
        RejectionOverturned,
        Undecided
    }

    /// @param amount Paid to the creator when the milestone is released.
    /// @param workDuration Time to submit, counted from the moment the previous milestone is released, or from full
    /// funding for the first milestone.
    struct Terms {
        uint128 amount;
        uint64 workDuration;
    }

    event Contributed(address indexed from, uint256 amount);
    event StageChanged(uint256 indexed milestone, uint256 attempt, Stage stage);
    event AttemptEnded(uint256 indexed milestone, uint256 attempt, Result result);
    event StateChanged(ProjectState state);
    event Withdrawn(uint256 amount);
    event Refunded(address indexed to, uint256 amount);

    error BadTerms();
    error Unauthorized();
    error WrongState();
    error TooLate();
    error TooEarly();
    error NothingToDo();
    /// @notice The token moved a different amount than asked.
    error Inexact();

    /// @notice Fund the project. Only what is still missing from the goal is taken.
    function contribute(uint256 amount) external;

    /// @notice A new attempt was submitted. Submitting over a rejection accepts that rejection. Coordinator only.
    function onSubmit() external;

    /// @notice The drawn reviewer decided. Coordinator only.
    function onDecision(bool approve) external;

    /// @notice The held decision was challenged. Coordinator only.
    function onChallenge() external;

    /// @notice The court decided. Coordinator only.
    function onVerdict(bool upheld) external;

    /// @notice The attempt ended without a usable decision. Coordinator only.
    function onUndecided() external;

    /// @notice Apply a decision that survived the 3 public days. Anyone may call.
    function finalize() external;

    /// @notice Leave a step whose deadline has passed. Anyone may call.
    function expire() external;

    /// @notice Pay out released milestones to the creator.
    function withdraw() external;

    /// @notice Pay the caller's share of the unreleased money once the project is Refundable.
    function refund() external;

    function state() external view returns (ProjectState);
    function stage() external view returns (Stage);

    /// @notice What the reviewer decided on the open attempt; only meaningful in Held and Challenged.
    function approved() external view returns (bool);

    /// @notice Index of the open milestone, from 0. Stays on the last one after completion.
    function current() external view returns (uint8);

    /// @notice Number of submissions on the open milestone; the first attempt is 1.
    function attempt() external view returns (uint8);
    function strikes() external view returns (uint8);
    function workDeadline() external view returns (uint64);

    /// @notice When InReview or Held began. A challenge does not move it.
    function stageSince() external view returns (uint64);

    /// @notice When the open attempt was challenged, or 0.
    function challengedAt() external view returns (uint64);
    function result(uint256 milestone, uint256 attempt) external view returns (Result);
    function contributionOf(address wallet) external view returns (uint256);
    function terms(uint256 milestone) external view returns (Terms memory);
    function milestoneCount() external view returns (uint256);

    /// @notice Total contributed. Not reduced by payouts.
    function raised() external view returns (uint256);

    /// @notice Released money the creator has not withdrawn yet.
    function creatorCredit() external view returns (uint256);

    /// @notice Money still owed to contributors; 0 until the project is Refundable.
    function refundPool() external view returns (uint256);

    function CREATOR() external view returns (address);
    function COORDINATOR() external view returns (address);
    function TOKEN() external view returns (IERC20);
    function GOAL() external view returns (uint256);
    function FUNDING_DEADLINE() external view returns (uint64);
    function MAX_GOAL() external view returns (uint256);
    function MIN_MILESTONE_AMOUNT() external view returns (uint256);
    function MAX_MILESTONES() external view returns (uint256);
    function MAX_STRIKES() external view returns (uint8);
    function MAX_ATTEMPTS() external view returns (uint8);
    function MAX_FUNDING_DURATION() external view returns (uint64);
    function MIN_WORK() external view returns (uint64);
    function MAX_TOTAL_WORK() external view returns (uint64);
    function CHALLENGE_WINDOW() external view returns (uint64);
    function RETRY_PERIOD() external view returns (uint64);
    function REVIEW_LIMIT() external view returns (uint64);
    function APPEAL_LIMIT() external view returns (uint64);
}
