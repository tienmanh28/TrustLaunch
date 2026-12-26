// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IDrawModule} from "./IDrawModule.sol";
import {IReviewCoordinator} from "./IReviewCoordinator.sol";
import {IReviewerPool} from "./IReviewerPool.sol";

/// @notice Lets three drawn jurors judge a challenged decision. Holds no money: bonds sit in ReviewerPool.
interface IAppealCourt is IDrawModule {
    /// @param drawPlusOne Last panel draw + 1, or 0 when no panel was ever asked for.
    /// @param publicUntil End of the 3 public days of the decision. No vote opens before it.
    /// @param panelCaller Whoever paid for the last panel draw, or 0. Gets the bounty of an overturned decision.
    /// @param votes 0 not revealed, 1 uphold the decision, 2 overturn it.
    struct Case {
        bytes32 projectId;
        address challenger;
        uint32 drawPlusOne;
        uint8 milestone;
        uint8 attempt;
        uint8 reveals;
        bool settled;
        uint64 challengedAt;
        uint64 publicUntil;
        address panelCaller;
        bytes32[3] sealedVotes;
        uint8[3] votes;
    }

    event Challenged(
        uint256 indexed caseId,
        bytes32 indexed projectId,
        uint256 milestone,
        uint256 attempt,
        address challenger,
        bytes32 hash,
        string uri
    );
    event EvidenceAdded(uint256 indexed caseId, address indexed from, bytes32 hash, string uri);
    event Committed(uint256 indexed caseId, address indexed juror);
    event Revealed(uint256 indexed caseId, address indexed juror, uint8 vote);
    /// @param verdict 0 Undecided, 1 Upheld, 2 Overturned.
    event CaseSettled(uint256 indexed caseId, uint8 verdict);

    error UnknownProject();
    /// @notice The hash is zero or the URI is not 1 to 256 bytes long.
    error BadEvidence();
    error WrongState();
    error TooLate();
    error TooEarly();
    error NotJuror();
    /// @notice The vote is not 1 or 2, or does not match the sealed vote.
    error BadReveal();

    /// @notice Challenge the held decision for a 75 mUSDC bond. ETH, if any, buys the panel draw.
    /// @dev Send the ETH here: whoever pays for the panel later gets the bounty instead of the challenger.
    function challenge(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri)
        external
        payable
        returns (uint256 caseId);

    /// @notice Draw a panel when none was asked for yet or the last draw failed. Anyone may pay for it.
    /// @dev The caller replaces any earlier one, earns the 40 mUSDC bounty if the decision is overturned, and cannot be
    /// drawn for this case.
    function requestPanel(uint256 caseId) external payable;

    /// @notice Publish a copy of the evidence or an argument. Kept in events only.
    function addEvidence(uint256 caseId, bytes32 hash, string calldata uri) external;

    /// @notice Seal a vote made with voteHash. It cannot be changed.
    function commit(uint256 caseId, bytes32 sealedVote) external;

    /// @notice Open a sealed vote, within one day after sealing ends.
    function reveal(uint256 caseId, uint8 vote, bytes32 salt) external;

    /// @notice Count the votes and move the money. Anyone may call.
    function settle(uint256 caseId) external;

    /// @notice The value to pass to commit. Bound to chain, court, case and juror so it cannot be copied.
    function voteHash(uint256 caseId, address juror, uint8 vote, bytes32 salt) external view returns (bytes32);
    function getCase(uint256 caseId) external view returns (Case memory);
    function caseCount() external view returns (uint256);

    function POOL() external view returns (IReviewerPool);
    function COORDINATOR() external view returns (IReviewCoordinator);
    function REVIEWER_SEAT() external view returns (uint96);
    function BOND() external view returns (uint96);
    function BOUNTY() external view returns (uint96);
    function NO_PANEL_FEE() external view returns (uint96);
    function JUROR_FEE() external view returns (uint96);
    function MINORITY_SLASH() external view returns (uint96);
    function SILENT_SLASH() external view returns (uint96);
    function COMMIT_PERIOD() external view returns (uint64);
    function REVEAL_PERIOD() external view returns (uint64);
    function DRAW_WINDOW() external view returns (uint64);
}
