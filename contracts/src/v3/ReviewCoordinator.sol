// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {IDrawModule} from "./interfaces/IDrawModule.sol";
import {IMilestoneEscrow} from "./interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "./interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "./interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "./interfaces/IReviewerPool.sol";

/// @title ReviewCoordinator
/// @notice Takes submissions, has a reviewer drawn, records the decision and settles the reviewer's pay.
/// @dev Holds no token and no ETH. `budget` says how much of its ReviewerPool funds belongs to each project.
/// The escrow of a project is always looked up in the registry, so a self-deployed escrow is never trusted.
contract ReviewCoordinator is IReviewCoordinator, ReentrancyGuard {
    /// @dev The booleans exist so that settle never has to ask the Court anything.
    struct Attempt {
        uint32 drawPlusOne;
        Decision decision;
        bool settled;
        bool challenged;
        bool verdictIn;
        bool overturned;
        uint64 submittedAt;
        uint64 requestedAt;
    }

    /// @dev What a draw tag stands for.
    struct Tag {
        bytes32 projectId;
        uint128 milestone;
        uint128 attempt;
    }

    uint96 public constant SEAT = 200e6;
    uint96 public constant FEE = 20e6;
    uint96 public constant SILENT_SLASH = 40e6;
    /// @notice One fee for each of the 4 attempts an escrow allows per milestone.
    uint256 public constant BUDGET_PER_MILESTONE = 4 * uint256(FEE);
    uint64 public constant REVIEW_PERIOD = 2 days;
    uint64 public constant DRAW_WINDOW = 14 days;
    uint64 public constant REDRAW_DELAY = 6 days;
    uint256 public constant MIN_WALLETS = 8;

    uint256 private constant MAX_URI_LENGTH = 256;

    IReviewerPool public immutable POOL;
    IProjectRegistry public immutable REGISTRY;
    address public immutable COURT;

    mapping(bytes32 projectId => uint256) public budget;
    mapping(bytes32 projectId => uint256) public openAttempts;
    mapping(bytes32 projectId => mapping(uint256 milestone => mapping(uint256 attempt => Attempt))) public attempts;
    Tag[] private _tags;

    modifier onlyCourt() {
        if (msg.sender != COURT) revert Unauthorized();
        _;
    }

    constructor(IReviewerPool pool, IProjectRegistry registry, address court) {
        POOL = pool;
        REGISTRY = registry;
        COURT = court;
    }

    // ----------------------------------------------------------------------------------------------- budget

    /// @inheritdoc IReviewCoordinator
    function openBudget(bytes32 projectId, address creator, uint256 milestones) external {
        if (msg.sender != address(REGISTRY)) revert Unauthorized();
        if (POOL.walletCount() < MIN_WALLETS) revert PoolTooSmall();

        uint256 amount = BUDGET_PER_MILESTONE * milestones;
        budget[projectId] = amount;
        emit BudgetOpened(projectId, amount);
        POOL.collect(creator, amount);
    }

    /// @inheritdoc IReviewCoordinator
    function closeBudget(bytes32 projectId) external nonReentrant {
        IMilestoneEscrow escrow = _escrow(projectId);
        IMilestoneEscrow.ProjectState state = escrow.state();
        bool over =
            state == IMilestoneEscrow.ProjectState.Refundable || state == IMilestoneEscrow.ProjectState.Completed;
        // An open attempt may still owe its reviewer a fee.
        if (!over || openAttempts[projectId] != 0) revert TooEarly();
        uint256 amount = budget[projectId];
        if (amount == 0) revert WrongState();

        budget[projectId] = 0;
        emit BudgetClosed(projectId, amount);
        POOL.pay(escrow.CREATOR(), amount);
    }

    // ----------------------------------------------------------------------------------------------- review

    /// @inheritdoc IReviewCoordinator
    function submit(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri)
        external
        payable
        nonReentrant
    {
        IMilestoneEscrow escrow = _escrow(projectId);
        if (msg.sender != escrow.CREATOR()) revert Unauthorized();
        _checkEvidence(hash, uri);
        if (milestone != escrow.current()) revert WrongState();

        escrow.onSubmit();
        uint256 attempt = escrow.attempt();
        attempts[projectId][milestone][attempt].submittedAt = _now();
        ++openAttempts[projectId];
        emit Submitted(projectId, milestone, attempt, hash, uri);

        // Without ETH the clock still starts, so a stopped VRF wrapper cannot cost the creator the deadline.
        if (msg.value != 0) _requestReviewer(projectId, milestone, attempt);
    }

    /// @inheritdoc IReviewCoordinator
    function requestReviewer(bytes32 projectId, uint256 milestone, uint256 attempt) external payable nonReentrant {
        Attempt storage a = attempts[projectId][milestone][attempt];
        if (!_isInReview(_escrow(projectId), milestone, attempt)) revert WrongState();
        if (a.settled || !_needsDraw(a)) revert WrongState();
        if (block.timestamp > a.submittedAt + DRAW_WINDOW) revert TooLate();
        // Longer than an ordinary lock on a seat, so blocking the next draw has to be paid for again.
        if (a.drawPlusOne != 0 && block.timestamp <= a.requestedAt + REDRAW_DELAY) revert TooEarly();

        _requestReviewer(projectId, milestone, attempt);
    }

    /// @inheritdoc IReviewCoordinator
    function decide(
        bytes32 projectId,
        uint256 milestone,
        uint256 attempt,
        Decision decision,
        bytes32 reportHash,
        string calldata uri
    ) external nonReentrant {
        Attempt storage a = attempts[projectId][milestone][attempt];
        if (decision == Decision.None || a.decision != Decision.None || a.settled) revert WrongState();
        (IReviewerPool.Status status, uint64 resolvedAt, uint256 seatId) = _draw(a);
        if (status != IReviewerPool.Status.Found) revert WrongState();
        if (msg.sender != POOL.seatOwner(seatId)) revert Unauthorized();
        if (block.timestamp > resolvedAt + REVIEW_PERIOD) revert TooLate();
        _checkEvidence(reportHash, uri);

        a.decision = decision;
        emit Decided(projectId, milestone, attempt, msg.sender, decision, reportHash, uri);
        IMilestoneEscrow escrow = _escrow(projectId);
        if (decision != Decision.Unavailable) {
            escrow.onDecision(decision == Decision.Approved);
            return;
        }

        // Nobody can prove later whether a file could be downloaded, so this decision cannot be challenged. The
        // fee is burned: paying it would reward false reports, returning it would make dead links free to retry.
        _markSettled(a, projectId, milestone, attempt);
        budget[projectId] -= FEE;
        POOL.burn(FEE);
        POOL.release(seatId);
        _reportUndecided(escrow, milestone, attempt);
    }

    /// @inheritdoc IReviewCoordinator
    function settle(bytes32 projectId, uint256 milestone, uint256 attempt) external nonReentrant {
        Attempt storage a = attempts[projectId][milestone][attempt];
        if (a.submittedAt == 0 || a.settled) revert WrongState();

        if (a.decision != Decision.None) _settleDecided(a, projectId, milestone, attempt);
        else if (_needsDraw(a)) _settleWithoutReviewer(a, projectId, milestone, attempt);
        else _settleSilentReviewer(a, projectId, milestone, attempt);
    }

    // ------------------------------------------------------------------------------------------------ court

    /// @inheritdoc IReviewCoordinator
    function onChallenge(bytes32 projectId, uint256 milestone, address challenger)
        external
        onlyCourt
        returns (uint256 attempt)
    {
        IMilestoneEscrow escrow = _escrow(projectId);
        if (milestone != escrow.current() || escrow.stage() != IMilestoneEscrow.Stage.Held) revert WrongState();
        attempt = escrow.attempt();
        Attempt storage a = attempts[projectId][milestone][attempt];

        bool isCreator = challenger == escrow.CREATOR();
        if (a.decision == Decision.Approved) {
            if (isCreator || challenger == reviewerOf(projectId, milestone, attempt)) revert Unauthorized();
        } else if (!isCreator) {
            // There is one challenge per decision; an outsider could waste the creator's.
            revert Unauthorized();
        }

        a.challenged = true;
        escrow.onChallenge();
    }

    /// @inheritdoc IReviewCoordinator
    function onVerdict(bytes32 projectId, uint256 milestone, uint256 attempt, Verdict verdict) external onlyCourt {
        Attempt storage a = attempts[projectId][milestone][attempt];
        a.verdictIn = true;
        a.overturned = verdict == Verdict.Overturned;
        IMilestoneEscrow escrow = _escrow(projectId);

        // expire may have closed the attempt after 10 days; the bonds and slashes below still follow the votes.
        if (escrow.result(milestone, attempt) == IMilestoneEscrow.Result.None) {
            bool late = block.timestamp > escrow.challengedAt() + escrow.APPEAL_LIMIT();
            if (late || verdict == Verdict.Undecided) escrow.onUndecided();
            else escrow.onVerdict(verdict == Verdict.Upheld);
        }
        if (verdict == Verdict.Overturned) {
            (,, uint256 seatId) = _draw(a);
            POOL.slashReview(seatId, SEAT, COURT);
        }
    }

    // ------------------------------------------------------------------------------------------------ views

    /// @inheritdoc IDrawModule
    function isExcluded(uint256 tag, address wallet) external view returns (bool) {
        Tag storage t = _tags[tag];
        return isParty(t.projectId, t.milestone, t.attempt, wallet);
    }

    /// @inheritdoc IReviewCoordinator
    function isParty(bytes32 projectId, uint256 milestone, uint256 attempt, address wallet) public view returns (bool) {
        IMilestoneEscrow escrow = _escrow(projectId);
        if (wallet == escrow.CREATOR() || escrow.contributionOf(wallet) != 0) return true;
        for (uint256 i = 1; i <= attempt; ++i) {
            if (wallet == reviewerOf(projectId, milestone, i)) return true;
        }
        return false;
    }

    /// @inheritdoc IReviewCoordinator
    function reviewerOf(bytes32 projectId, uint256 milestone, uint256 attempt) public view returns (address) {
        (IReviewerPool.Status status,, uint256 seatId) = _draw(attempts[projectId][milestone][attempt]);
        return status == IReviewerPool.Status.Found ? POOL.seatOwner(seatId) : address(0);
    }

    // --------------------------------------------------------------------------------------- settle, by case

    /// @dev No reviewer could be drawn in 14 days. Nobody is at fault, so nobody pays.
    function _settleWithoutReviewer(Attempt storage a, bytes32 projectId, uint256 milestone, uint256 attempt) private {
        if (block.timestamp <= a.submittedAt + DRAW_WINDOW) revert TooEarly();
        _markSettled(a, projectId, milestone, attempt);
        _reportUndecided(_escrow(projectId), milestone, attempt);
    }

    function _settleSilentReviewer(Attempt storage a, bytes32 projectId, uint256 milestone, uint256 attempt) private {
        (IReviewerPool.Status status, uint64 resolvedAt, uint256 seatId) = _draw(a);
        // After at most 3 days anyone can end the wait with processDraws: a delay, never a dead end.
        if (status == IReviewerPool.Status.Waiting) revert TooEarly();
        if (block.timestamp <= resolvedAt + REVIEW_PERIOD) revert TooEarly();

        _markSettled(a, projectId, milestone, attempt);
        POOL.slashReview(seatId, SILENT_SLASH, address(this));
        POOL.burn(SILENT_SLASH);
        POOL.release(seatId);
        _reportUndecided(_escrow(projectId), milestone, attempt);
    }

    function _settleDecided(Attempt storage a, bytes32 projectId, uint256 milestone, uint256 attempt) private {
        // The deposit must stay locked until the votes are counted, even if the escrow gave up after 10 days.
        if (a.challenged && !a.verdictIn) revert TooEarly();

        _markSettled(a, projectId, milestone, attempt);
        IMilestoneEscrow escrow = _escrow(projectId);
        // finalize itself reverts while the 3 public days are running.
        if (escrow.result(milestone, attempt) == IMilestoneEscrow.Result.None) escrow.finalize();

        (,, uint256 seatId) = _draw(a);
        if (!a.overturned) {
            budget[projectId] -= FEE;
            POOL.pay(POOL.seatOwner(seatId), FEE);
        }
        POOL.release(seatId);
    }

    // --------------------------------------------------------------------------------------------- internals

    function _requestReviewer(bytes32 projectId, uint256 milestone, uint256 attempt) private {
        uint256 tag = _tags.length;
        _tags.push(Tag(projectId, SafeCast.toUint128(milestone), SafeCast.toUint128(attempt)));
        Attempt storage a = attempts[projectId][milestone][attempt];
        // Written before the call: requestDraw ends by handing control to the caller together with the ETH
        // refund, and an attempt that looked undrawn at that moment could be drawn twice.
        a.drawPlusOne = SafeCast.toUint32(POOL.drawCount() + 1);
        a.requestedAt = _now();
        POOL.requestDraw{value: msg.value}(tag, 1, msg.sender);
    }

    function _markSettled(Attempt storage a, bytes32 projectId, uint256 milestone, uint256 attempt) private {
        a.settled = true;
        --openAttempts[projectId];
        emit Settled(projectId, milestone, attempt);
    }

    /// @dev expire may have closed the attempt already, and a result is written only once.
    function _reportUndecided(IMilestoneEscrow escrow, uint256 milestone, uint256 attempt) private {
        if (escrow.result(milestone, attempt) == IMilestoneEscrow.Result.None) escrow.onUndecided();
    }

    function _escrow(bytes32 projectId) private view returns (IMilestoneEscrow) {
        address escrow = REGISTRY.escrowOf(projectId);
        if (escrow == address(0)) revert UnknownProject();
        return IMilestoneEscrow(escrow);
    }

    function _isInReview(IMilestoneEscrow escrow, uint256 milestone, uint256 attempt) private view returns (bool) {
        return escrow.stage() == IMilestoneEscrow.Stage.InReview && escrow.current() == milestone
            && escrow.attempt() == attempt;
    }

    /// @dev Whether no draw was requested yet, or the last one failed.
    function _needsDraw(Attempt storage a) private view returns (bool) {
        (IReviewerPool.Status status,,) = _draw(a);
        return status == IReviewerPool.Status.Failed;
    }

    /// @dev Without a request this answers Failed: as far as the caller is concerned nobody was drawn.
    function _draw(Attempt storage a)
        private
        view
        returns (IReviewerPool.Status status, uint64 resolvedAt, uint256 seatId)
    {
        if (a.drawPlusOne == 0) return (IReviewerPool.Status.Failed, 0, 0);
        uint32[] memory seats;
        (status, resolvedAt, seats) = POOL.drawResult(a.drawPlusOne - 1);
        if (status == IReviewerPool.Status.Found) seatId = seats[0];
    }

    function _checkEvidence(bytes32 hash, string calldata uri) private pure {
        uint256 length = bytes(uri).length;
        if (hash == bytes32(0) || length == 0 || length > MAX_URI_LENGTH) revert BadEvidence();
    }

    function _now() private view returns (uint64) {
        return uint64(block.timestamp);
    }
}
