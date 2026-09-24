// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "./interfaces/IERC20.sol";
import {MilestoneEscrow} from "./MilestoneEscrow.sol";

/// @notice Phase 2 registry and factory for independent milestone escrows.
/// @dev A project ID belongs to one creator and one slug hash. Metadata is immutable after creation.
contract ProjectRegistry {
    uint256 public constant MAX_SLUG_LENGTH = 64;
    uint256 public constant MAX_METADATA_URI_LENGTH = 256;

    struct Project {
        address creator;
        address escrow;
        bytes32 slugHash;
        bytes32 metadataHash;
        string metadataURI;
    }

    struct ProjectInput {
        string slug;
        bytes32 metadataHash;
        string metadataURI;
        address reviewer;
        uint256 fundingGoal;
        uint64 fundingDeadline;
        uint64 reviewPeriod;
        uint64 retryPeriod;
        MilestoneEscrow.MilestoneInput[] milestones;
    }

    IERC20 public immutable fundingToken;

    mapping(bytes32 => Project) private projects;
    mapping(address => bytes32) public projectIdByEscrow;
    bytes32[] private projectIds;

    error ZeroAddress();
    error InvalidFundingToken();
    error InvalidSlug();
    error InvalidMetadata();
    error DuplicateProject(bytes32 projectId);
    error UnknownProject(bytes32 projectId);
    error InvalidProjectIndex(uint256 index);

    event ProjectCreated(
        bytes32 indexed projectId,
        address indexed creator,
        address indexed escrow,
        bytes32 slugHash,
        bytes32 metadataHash,
        string metadataURI
    );

    constructor(IERC20 fundingToken_) {
        if (address(fundingToken_) == address(0)) revert ZeroAddress();
        if (address(fundingToken_).code.length == 0) revert InvalidFundingToken();
        fundingToken = fundingToken_;
    }

    function projectIdFor(address creator, string memory slug) public pure returns (bytes32) {
        return keccak256(abi.encode(creator, _slugHash(slug)));
    }

    function projectCount() external view returns (uint256) {
        return projectIds.length;
    }

    function projectIdAt(uint256 index) external view returns (bytes32) {
        if (index >= projectIds.length) revert InvalidProjectIndex(index);
        return projectIds[index];
    }

    function getProject(bytes32 projectId) external view returns (Project memory) {
        Project memory project = projects[projectId];
        if (project.escrow == address(0)) revert UnknownProject(projectId);
        return project;
    }

    function createProject(ProjectInput calldata input) external returns (bytes32 projectId, address escrow) {
        bytes32 slugHash = _slugHash(input.slug);
        uint256 uriLength = bytes(input.metadataURI).length;
        if (input.metadataHash == bytes32(0) || uriLength == 0 || uriLength > MAX_METADATA_URI_LENGTH) {
            revert InvalidMetadata();
        }

        projectId = keccak256(abi.encode(msg.sender, slugHash));
        if (projects[projectId].escrow != address(0)) revert DuplicateProject(projectId);

        escrow = address(
            new MilestoneEscrow(
                fundingToken,
                msg.sender,
                input.reviewer,
                input.fundingGoal,
                input.fundingDeadline,
                input.reviewPeriod,
                input.retryPeriod,
                input.milestones
            )
        );

        projects[projectId] = Project({
            creator: msg.sender,
            escrow: escrow,
            slugHash: slugHash,
            metadataHash: input.metadataHash,
            metadataURI: input.metadataURI
        });
        projectIdByEscrow[escrow] = projectId;
        projectIds.push(projectId);

        emit ProjectCreated(projectId, msg.sender, escrow, slugHash, input.metadataHash, input.metadataURI);
    }

    function _slugHash(string memory slug) private pure returns (bytes32) {
        bytes memory characters = bytes(slug);
        uint256 length = characters.length;
        if (length < 3 || length > MAX_SLUG_LENGTH) revert InvalidSlug();

        for (uint256 i; i < length; ++i) {
            bytes1 character = characters[i];
            bool letter = character >= 0x61 && character <= 0x7a;
            bool digit = character >= 0x30 && character <= 0x39;
            bool separator = character == 0x2d;
            if (!(letter || digit || separator)) revert InvalidSlug();
            if (separator && (i == 0 || i == length - 1 || characters[i - 1] == 0x2d)) revert InvalidSlug();
        }

        return keccak256(characters);
    }
}
