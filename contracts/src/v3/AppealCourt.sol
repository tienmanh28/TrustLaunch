// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {IAppealCourt} from "./interfaces/IAppealCourt.sol";
import {IDrawModule} from "./interfaces/IDrawModule.sol";
import {IMilestoneEscrow} from "./interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "./interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "./interfaces/IReviewerPool.sol";

/// @title AppealCourt
/// @notice A bond can be put behind the claim that a decision is wrong: against an approval by anyone except the
/// creator and the reviewer, against a rejection by the creator only. Three drawn jurors judge the milestone's
/// evidence with sealed votes, and the losing side pays.
/// @dev Holds no token and no ETH. Between transactions its ReviewerPool funds are exactly BOND for each
/// unsettled case, which is what makes every payout below affordable.
contract AppealCourt is IAppealCourt, ReentrancyGuard {
    uint96 public constant REVIEWER_SEAT = 200e6;
    uint96 public constant BOND = 75e6;
    uint96 public constant BOUNTY = 40e6;
    uint96 public constant NO_PANEL_FEE = 20e6;
    uint96 public constant JUROR_FEE = 15e6;
    uint96 public constant MINORITY_SLASH = 20e6;
    uint96 public constant SILENT_SLASH = 40e6;
    uint64 public constant COMMIT_PERIOD = 2 days;
    uint64 public constant REVEAL_PERIOD = 1 days;
    uint64 public constant DRAW_WINDOW = 3 days;

    uint8 private constant PANEL = 3;
    uint8 private constant MAJORITY = 2;
    uint8 private constant UPHOLD = 1;
    uint8 private constant OVERTURN = 2;
    uint256 private constant MAX_URI_LENGTH = 256;

    IReviewerPool public immutable POOL;
    IReviewCoordinator public immutable COORDINATOR;

    Case[] private _cases;

    constructor(IReviewerPool pool, IReviewCoordinator coordinator) {
        POOL = pool;
        COORDINATOR = coordinator;
    }

    // -------------------------------------------------------------------------------------------- challenge

    /// @inheritdoc IAppealCourt
    function challenge(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri)
        external
        payable
        nonReentrant
        returns (uint256 caseId)
    {
        _checkEvidence(hash, uri);
        IMilestoneEscrow escrow = IMilestoneEscrow(COORDINATOR.REGISTRY().escrowOf(projectId));
        if (address(escrow) == address(0)) revert UnknownProject();
        uint256 attempt = COORDINATOR.onChallenge(projectId, milestone, msg.sender);

        caseId = _cases.length;
        Case storage c = _cases.push();
        c.projectId = projectId;
        c.challenger = msg.sender;
        c.milestone = SafeCast.toUint8(milestone);
        c.attempt = SafeCast.toUint8(attempt);
        c.challengedAt = _now();
        c.publicUntil = escrow.stageSince() + escrow.CHALLENGE_WINDOW();
        emit Challenged(caseId, projectId, milestone, attempt, msg.sender, hash, uri);
        POOL.collect(msg.sender, BOND);

        // Without ETH the money is still stopped, so a broken VRF wrapper cannot let a bad approval through.
        if (msg.value != 0) _requestPanel(c, caseId);
    }

    /// @inheritdoc IAppealCourt
    function requestPanel(uint256 caseId) external payable nonReentrant {
        Case storage c = _openCase(caseId);
        (IReviewerPool.Status status,,) = _panel(c);
        if (status != IReviewerPool.Status.Failed) revert WrongState();
        if (block.timestamp > c.challengedAt + DRAW_WINDOW) revert TooLate();
        _requestPanel(c, caseId);
    }

    /// @inheritdoc IAppealCourt
    function addEvidence(uint256 caseId, bytes32 hash, string calldata uri) external {
        _openCase(caseId);
        _checkEvidence(hash, uri);
        emit EvidenceAdded(caseId, msg.sender, hash, uri);
    }

    // ------------------------------------------------------------------------------------------------ votes

    /// @inheritdoc IAppealCourt
    function commit(uint256 caseId, bytes32 sealedVote) external nonReentrant {
        Case storage c = _openCase(caseId);
        (uint256 juror, uint64 sealingEnds) = _jurorSeat(c);
        if (block.timestamp > sealingEnds) revert TooLate();
        if (sealedVote == bytes32(0) || c.sealedVotes[juror] != bytes32(0)) revert WrongState();

        c.sealedVotes[juror] = sealedVote;
        emit Committed(caseId, msg.sender);
    }

    /// @inheritdoc IAppealCourt
    function reveal(uint256 caseId, uint8 vote, bytes32 salt) external nonReentrant {
        Case storage c = _openCase(caseId);
        (uint256 juror, uint64 sealingEnds) = _jurorSeat(c);
        if (block.timestamp <= sealingEnds) revert TooEarly();
        if (block.timestamp > sealingEnds + REVEAL_PERIOD) revert TooLate();
        if (c.votes[juror] != 0) revert WrongState();
        if (vote != UPHOLD && vote != OVERTURN) revert BadReveal();
        if (voteHash(caseId, msg.sender, vote, salt) != c.sealedVotes[juror]) revert BadReveal();

        c.votes[juror] = vote;
        ++c.reveals;
        emit Revealed(caseId, msg.sender, vote);
    }

    // ----------------------------------------------------------------------------------------------- settle

    /// @inheritdoc IAppealCourt
    function settle(uint256 caseId) external nonReentrant {
        Case storage c = _openCase(caseId);
        (IReviewerPool.Status status, uint64 resolvedAt, uint32[] memory seats) = _panel(c);
        if (status == IReviewerPool.Status.Waiting) revert TooEarly();
        if (status == IReviewerPool.Status.Failed) {
            if (block.timestamp <= c.challengedAt + DRAW_WINDOW) revert TooEarly();
            c.settled = true;
            _settleWithoutPanel(c, caseId);
            return;
        }
        if (c.reveals != PANEL && block.timestamp <= _sealingEnds(c, resolvedAt) + REVEAL_PERIOD) revert TooEarly();
        c.settled = true;
        _settleWithPanel(c, caseId, seats);
    }

    /// @dev The fee keeps an abandoned challenge from being a cheap way to lock the reviewer's seat for 8 days.
    /// It is not charged once a panel was asked for: a failed draw is not the challenger's fault.
    function _settleWithoutPanel(Case storage c, uint256 caseId) private {
        emit CaseSettled(caseId, uint8(IReviewCoordinator.Verdict.Undecided));
        COORDINATOR.onVerdict(c.projectId, c.milestone, c.attempt, IReviewCoordinator.Verdict.Undecided);
        uint256 fee = c.drawPlusOne == 0 ? NO_PANEL_FEE : 0;
        POOL.pay(c.challenger, BOND - fee);
        if (fee != 0) POOL.burn(fee);
    }

    function _settleWithPanel(Case storage c, uint256 caseId, uint32[] memory seats) private {
        uint8[3] memory votes = c.votes;
        IReviewCoordinator.Verdict verdict = _count(votes);
        emit CaseSettled(caseId, uint8(verdict));

        // Losers first: what they really pay decides how much there is to share out.
        uint256 slashed = _slashJurors(votes, seats, verdict);
        COORDINATOR.onVerdict(c.projectId, c.milestone, c.attempt, verdict);
        uint256 left;
        if (verdict == IReviewCoordinator.Verdict.Upheld) left = _payUpheld(c, votes, seats, slashed);
        else if (verdict == IReviewCoordinator.Verdict.Overturned) left = _payOverturned(c, votes, seats, slashed);
        else left = _payUndecided(c, votes, seats, slashed);

        // Burned, not shared, so that nobody can gain by staging a case against themselves.
        if (left != 0) POOL.burn(left);
        for (uint256 i; i < PANEL; ++i) {
            POOL.release(seats[i]);
        }
    }

    /// @dev Each _pay function returns the part of the money in the case that nobody gets.
    function _payUpheld(Case storage c, uint8[3] memory votes, uint32[] memory seats, uint256 slashed)
        private
        returns (uint256)
    {
        uint256 fees = _payJurors(votes, seats, UPHOLD, JUROR_FEE);
        POOL.pay(COORDINATOR.reviewerOf(c.projectId, c.milestone, c.attempt), BOND - fees);
        return slashed;
    }

    function _payOverturned(Case storage c, uint8[3] memory votes, uint32[] memory seats, uint256 slashed)
        private
        returns (uint256)
    {
        uint256 fees = _payJurors(votes, seats, OVERTURN, JUROR_FEE);
        POOL.pay(c.challenger, BOND);
        POOL.pay(c.panelCaller, BOUNTY);
        return uint256(REVIEWER_SEAT) - BOUNTY - fees + slashed;
    }

    /// @dev The bond goes back in full, so jurors who voted can only be paid from what silent jurors lost. That
    /// may be less than usual, or nothing, when their reserve was already used up.
    function _payUndecided(Case storage c, uint8[3] memory votes, uint32[] memory seats, uint256 slashed)
        private
        returns (uint256)
    {
        POOL.pay(c.challenger, BOND);
        if (c.reveals == 0) return slashed;
        uint256 share = slashed / c.reveals;
        uint256 fee = share < JUROR_FEE ? share : JUROR_FEE;
        uint256 paid = _payJurors(votes, seats, UPHOLD, fee) + _payJurors(votes, seats, OVERTURN, fee);
        return slashed - paid;
    }

    function _payJurors(uint8[3] memory votes, uint32[] memory seats, uint8 side, uint256 fee)
        private
        returns (uint256 paid)
    {
        if (fee == 0) return 0;
        for (uint256 i; i < PANEL; ++i) {
            if (votes[i] != side) continue;
            paid += fee;
            POOL.pay(POOL.seatOwner(seats[i]), fee);
        }
    }

    /// @dev Silence costs twice a minority vote, so an unsure juror still does better by voting. Without a
    /// verdict there is no minority, and only silence is punished.
    function _slashJurors(uint8[3] memory votes, uint32[] memory seats, IReviewCoordinator.Verdict verdict)
        private
        returns (uint256 taken)
    {
        for (uint256 i; i < PANEL; ++i) {
            if (votes[i] == 0) {
                taken += POOL.slashJuror(seats[i], SILENT_SLASH);
            } else if (verdict != IReviewCoordinator.Verdict.Undecided && votes[i] != uint8(verdict)) {
                taken += POOL.slashJuror(seats[i], MINORITY_SLASH);
            }
        }
    }

    /// @dev Verdict and vote share their numbers on purpose: 1 is uphold, 2 is overturn.
    function _count(uint8[3] memory votes) private pure returns (IReviewCoordinator.Verdict) {
        uint256 upholds;
        uint256 overturns;
        for (uint256 i; i < PANEL; ++i) {
            if (votes[i] == UPHOLD) ++upholds;
            else if (votes[i] == OVERTURN) ++overturns;
        }
        if (upholds >= MAJORITY) return IReviewCoordinator.Verdict.Upheld;
        if (overturns >= MAJORITY) return IReviewCoordinator.Verdict.Overturned;
        return IReviewCoordinator.Verdict.Undecided;
    }

    // ------------------------------------------------------------------------------------------------ views

    /// @inheritdoc IDrawModule
    function isExcluded(uint256 tag, address wallet) external view returns (bool) {
        Case storage c = _cases[tag];
        // The caller of the panel would be paid to vote for overturning.
        return wallet == c.challenger || wallet == c.panelCaller
            || COORDINATOR.isParty(c.projectId, c.milestone, c.attempt, wallet);
    }

    /// @inheritdoc IAppealCourt
    function voteHash(uint256 caseId, address juror, uint8 vote, bytes32 salt) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), caseId, juror, vote, salt));
    }

    /// @inheritdoc IAppealCourt
    function getCase(uint256 caseId) external view returns (Case memory) {
        return _cases[caseId];
    }

    /// @inheritdoc IAppealCourt
    function caseCount() external view returns (uint256) {
        return _cases.length;
    }

    // --------------------------------------------------------------------------------------------- internals

    function _requestPanel(Case storage c, uint256 caseId) private {
        // Written before the call: requestDraw ends by handing control to the payer together with the ETH refund.
        // A case that looked undrawn at that moment could be settled for the no-panel price, voiding an approval.
        c.drawPlusOne = SafeCast.toUint32(POOL.drawCount() + 1);
        c.panelCaller = msg.sender;
        POOL.requestDraw{value: msg.value}(caseId, PANEL, msg.sender);
    }

    function _openCase(uint256 caseId) private view returns (Case storage c) {
        if (caseId >= _cases.length) revert WrongState();
        c = _cases[caseId];
        if (c.settled) revert WrongState();
    }

    /// @dev Without a request this answers Failed: either way the case has no panel.
    function _panel(Case storage c)
        private
        view
        returns (IReviewerPool.Status status, uint64 resolvedAt, uint32[] memory seats)
    {
        if (c.drawPlusOne == 0) return (IReviewerPool.Status.Failed, 0, seats);
        return POOL.drawResult(c.drawPlusOne - 1);
    }

    /// @dev The caller's place on the panel and the end of the sealing phase.
    function _jurorSeat(Case storage c) private view returns (uint256 juror, uint64 sealingEnds) {
        (IReviewerPool.Status status, uint64 resolvedAt, uint32[] memory seats) = _panel(c);
        if (status != IReviewerPool.Status.Found) revert WrongState();
        sealingEnds = _sealingEnds(c, resolvedAt);
        for (; juror < PANEL; ++juror) {
            if (POOL.seatOwner(seats[juror]) == msg.sender) return (juror, sealingEnds);
        }
        revert NotJuror();
    }

    /// @dev A fixed moment, so the last juror to seal cannot choose when the others must reveal. Never before the
    /// public days end, so a challenger cannot rush a verdict past people who hold evidence.
    function _sealingEnds(Case storage c, uint64 resolvedAt) private view returns (uint64) {
        uint64 own = resolvedAt + COMMIT_PERIOD;
        return own > c.publicUntil ? own : c.publicUntil;
    }

    function _checkEvidence(bytes32 hash, string calldata uri) private pure {
        uint256 length = bytes(uri).length;
        if (hash == bytes32(0) || length == 0 || length > MAX_URI_LENGTH) revert BadEvidence();
    }

    function _now() private view returns (uint64) {
        return uint64(block.timestamp);
    }
}
