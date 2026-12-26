// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IDrawModule} from "./IDrawModule.sol";
import {IProjectRegistry} from "./IProjectRegistry.sol";
import {IReviewerPool} from "./IReviewerPool.sol";

/// @notice Runs submissions and reviews. Holds no money: the review budget sits in ReviewerPool.
interface IReviewCoordinator is IDrawModule {
    /// @notice Unavailable means no readable bytes match the evidence hash. It ends the attempt at once.
    enum Decision {
        None,
        Approved,
        Rejected,
        Unavailable
    }

    enum Verdict {
        Undecided,
        Upheld,
        Overturned
    }

    event BudgetOpened(bytes32 indexed projectId, uint256 amount);
    event BudgetClosed(bytes32 indexed projectId, uint256 amount);
    event Submitted(
        bytes32 indexed projectId, uint256 indexed milestone, uint256 attempt, bytes32 evidenceHash, string uri
    );
    event Decided(
        bytes32 indexed projectId,
        uint256 indexed milestone,
        uint256 attempt,
        address reviewer,
        Decision decision,
        bytes32 reportHash,
        string uri
    );
    event Settled(bytes32 indexed projectId, uint256 indexed milestone, uint256 attempt);

    error Unauthorized();
    error UnknownProject();
    /// @notice The hash is zero or the URI is not 1 to 256 bytes long.
    error BadEvidence();
    error WrongState();
    error TooLate();
    error TooEarly();
    /// @notice Fewer than 8 wallets hold a seat that has not asked to leave. New and slashed seats count too.
    error PoolTooSmall();

    /// @notice Collect the review budget of a new project from its creator. Registry only.
    function openBudget(bytes32 projectId, address creator, uint256 milestones) external;

    /// @notice Submit evidence for the open milestone. ETH, if any, buys the reviewer draw; the rest comes back.
    function submit(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri) external payable;

    /// @notice Draw a reviewer when none was asked for yet or the last draw failed. Anyone may pay for it.
    function requestReviewer(bytes32 projectId, uint256 milestone, uint256 attempt) external payable;

    /// @notice The drawn reviewer's decision, with the hash and URI of a report.
    function decide(
        bytes32 projectId,
        uint256 milestone,
        uint256 attempt,
        Decision decision,
        bytes32 reportHash,
        string calldata uri
    ) external;

    /// @notice Close an attempt: pay or slash the reviewer and free the seat. Anyone may call.
    function settle(bytes32 projectId, uint256 milestone, uint256 attempt) external;

    /// @notice Credit the unused budget to the creator once the project is over and every attempt is settled.
    function closeBudget(bytes32 projectId) external;

    /// @notice Check that `challenger` may challenge the held decision and stop the escrow clock. Court only.
    function onChallenge(bytes32 projectId, uint256 milestone, address challenger) external returns (uint256 attempt);

    /// @notice Report a verdict. An overturned reviewer's 200 moves to the Court's funds. Court only.
    function onVerdict(bytes32 projectId, uint256 milestone, uint256 attempt, Verdict verdict) external;

    /// @notice The wallet drawn for an attempt, or zero while nobody is.
    function reviewerOf(bytes32 projectId, uint256 milestone, uint256 attempt) external view returns (address);

    /// @notice Whether `wallet` is the creator, a contributor, or reviewed this milestone up to `attempt`.
    function isParty(bytes32 projectId, uint256 milestone, uint256 attempt, address wallet) external view returns (bool);
    function budget(bytes32 projectId) external view returns (uint256);

    /// @notice Number of submitted attempts that are not settled.
    function openAttempts(bytes32 projectId) external view returns (uint256);

    /// @return drawPlusOne Last draw + 1, or 0 when none was requested.
    /// @return decision The reviewer's decision.
    /// @return settled Whether money and seat are dealt with.
    /// @return challenged Whether a case was opened.
    /// @return verdictIn Whether the Court reported.
    /// @return overturned Whether the verdict was against the reviewer.
    /// @return submittedAt Submission time.
    /// @return requestedAt Time of the last draw request.
    function attempts(bytes32 projectId, uint256 milestone, uint256 attempt)
        external
        view
        returns (
            uint32 drawPlusOne,
            Decision decision,
            bool settled,
            bool challenged,
            bool verdictIn,
            bool overturned,
            uint64 submittedAt,
            uint64 requestedAt
        );

    function POOL() external view returns (IReviewerPool);
    function REGISTRY() external view returns (IProjectRegistry);
    function COURT() external view returns (address);
    function SEAT() external view returns (uint96);
    function FEE() external view returns (uint96);
    function SILENT_SLASH() external view returns (uint96);
    function BUDGET_PER_MILESTONE() external view returns (uint256);
    function REVIEW_PERIOD() external view returns (uint64);
    function DRAW_WINDOW() external view returns (uint64);
    function REDRAW_DELAY() external view returns (uint64);
    function MIN_WALLETS() external view returns (uint256);
}
