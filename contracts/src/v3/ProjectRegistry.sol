// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IAppealCourt} from "./interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "./interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "./interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "./interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "./interfaces/IReviewerPool.sol";
import {MilestoneEscrow} from "./MilestoneEscrow.sol";

/// @dev The one getter of the VRF base contract that the Registry has to read.
interface IVrfConsumer {
    function i_vrfV2PlusWrapper() external view returns (address);
}

/// @title ProjectRegistry
/// @notice Creates projects, and is the only list that tells genuine escrows from self-deployed copies.
/// @dev Deployed fourth, after ReviewerPool, ReviewCoordinator and AppealCourt, whose constructors were given
/// addresses that did not exist yet. This constructor proves that all of them came out right. If it reverts there
/// is no registry, the Coordinator rejects every call, and no project money can enter the system.
contract ProjectRegistry is IProjectRegistry, ReentrancyGuard {
    uint256 private constant MIN_SLUG_LENGTH = 3;
    uint256 private constant MAX_SLUG_LENGTH = 64;
    uint256 private constant MAX_URI_LENGTH = 256;

    IReviewCoordinator public immutable COORDINATOR;
    IERC20 public immutable TOKEN;

    mapping(bytes32 projectId => address) public escrowOf;
    mapping(address escrow => bytes32) public projectOf;

    constructor(IERC20 token, address wrapper, IReviewerPool pool, IReviewCoordinator coordinator, IAppealCourt court) {
        _checkPool(token, wrapper, pool, address(coordinator), address(court));
        _checkModules(pool, coordinator, court);
        COORDINATOR = coordinator;
        TOKEN = token;
    }

    /// @inheritdoc IProjectRegistry
    function createProject(
        string calldata slug,
        string calldata uri,
        bytes32 metadataHash,
        uint64 fundingDeadline,
        IMilestoneEscrow.Terms[] calldata terms
    ) external nonReentrant returns (bytes32 projectId, address escrow) {
        uint256 slugLength = bytes(slug).length;
        if (slugLength < MIN_SLUG_LENGTH || slugLength > MAX_SLUG_LENGTH) revert BadSlug();
        uint256 uriLength = bytes(uri).length;
        if (metadataHash == bytes32(0) || uriLength == 0 || uriLength > MAX_URI_LENGTH) revert BadEvidence();
        projectId = keccak256(abi.encode(msg.sender, keccak256(bytes(slug))));
        if (escrowOf[projectId] != address(0)) revert Exists();

        escrow = address(new MilestoneEscrow(msg.sender, address(COORDINATOR), TOKEN, fundingDeadline, terms));
        escrowOf[projectId] = escrow;
        projectOf[escrow] = projectId;
        emit ProjectCreated(projectId, msg.sender, escrow, slug, uri, metadataHash);
        // Always the caller: the Pool pulls this budget from whoever is named here, using that wallet's approval.
        COORDINATOR.openBudget(projectId, msg.sender, terms.length);
    }

    function _checkPool(IERC20 token, address wrapper, IReviewerPool pool, address coordinator, address court)
        private
        view
    {
        if (pool.TOKEN() != token) revert BadBinding();
        if (IVrfConsumer(address(pool)).i_vrfV2PlusWrapper() != wrapper) revert BadBinding();
        if (pool.COORDINATOR() != coordinator) revert BadBinding();
        if (pool.COURT() != court) revert BadBinding();
    }

    function _checkModules(IReviewerPool pool, IReviewCoordinator coordinator, IAppealCourt court) private view {
        if (coordinator.POOL() != pool) revert BadBinding();
        if (address(coordinator.REGISTRY()) != address(this)) revert BadBinding();
        if (coordinator.COURT() != address(court)) revert BadBinding();
        if (court.POOL() != pool) revert BadBinding();
        if (court.COORDINATOR() != coordinator) revert BadBinding();
        // An overturned reviewer pays one full seat; the payouts of the Court assume exactly that amount.
        if (coordinator.SEAT() != pool.SEAT()) revert BadBinding();
        if (court.REVIEWER_SEAT() != pool.SEAT()) revert BadBinding();
        if (court.SILENT_SLASH() > pool.RESERVE()) revert BadBinding();
    }
}
