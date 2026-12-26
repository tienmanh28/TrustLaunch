// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IMilestoneEscrow} from "./IMilestoneEscrow.sol";
import {IReviewCoordinator} from "./IReviewCoordinator.sol";

/// @notice Creates projects and is the only list of genuine escrows.
interface IProjectRegistry {
    event ProjectCreated(
        bytes32 indexed projectId,
        address indexed creator,
        address escrow,
        string slug,
        string metadataURI,
        bytes32 metadataHash
    );

    /// @notice The contracts do not all point at each other or disagree on a shared constant.
    error BadBinding();
    /// @notice The slug is not 3 to 64 bytes long.
    error BadSlug();
    /// @notice The metadata hash is zero or the URI is not 1 to 256 bytes long.
    error BadEvidence();
    /// @notice This creator already used this slug.
    error Exists();

    /// @notice Deploy the escrow of a new project and collect its review budget from the caller.
    /// @dev The caller must have approved ReviewerPool for 80 mUSDC per milestone.
    function createProject(
        string calldata slug,
        string calldata uri,
        bytes32 metadataHash,
        uint64 fundingDeadline,
        IMilestoneEscrow.Terms[] calldata terms
    ) external returns (bytes32 projectId, address escrow);

    /// @notice The escrow of a project, or zero if the project does not exist.
    function escrowOf(bytes32 projectId) external view returns (address);

    /// @notice The project of an escrow, or zero if this registry did not create it.
    function projectOf(address escrow) external view returns (bytes32);

    function COORDINATOR() external view returns (IReviewCoordinator);
    function TOKEN() external view returns (IERC20);
}
