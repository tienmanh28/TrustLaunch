// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IERC5192} from "./interfaces/IERC5192.sol";
import {IMilestoneEscrow} from "./interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "./interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "./interfaces/IReviewCoordinator.sol";

/// @title CredentialNFT
/// @notice Non-transferable "Project Completed" credential for the creator of a Completed v3 project.
/// @dev No owner, admin, setter, pause, upgrade, burn or revoke. The only state-changing entry point is the
/// permissionless issue(); every other mutating ERC-721 function reverts. Eligibility is derived solely from the
/// immutable coordinator, the registry it reports, and the project's escrow. The v3 registry creates every escrow
/// itself with a fixed coordinator, so unlike v2 there is no reviewer to check per project. The credential proves
/// that the full on-chain lifecycle completed; it does not prove project quality.
contract CredentialNFT is ERC721, IERC5192 {
    struct Credential {
        bytes32 projectId;
        address escrow;
        address creator;
        uint128 fundingGoal;
        uint32 milestoneCount;
        uint64 issuedAtBlock;
    }

    /// @notice Single root of trust, fixed at construction.
    IReviewCoordinator public immutable coordinator;
    /// @notice coordinator.REGISTRY() read once at construction.
    IProjectRegistry public immutable registry;

    mapping(uint256 tokenId => Credential) private _credentials;

    event CredentialIssued(
        uint256 indexed tokenId,
        bytes32 indexed projectId,
        address indexed creator,
        address escrow,
        uint256 fundingGoal,
        uint256 milestoneCount,
        uint256 issuedAtBlock
    );

    error InvalidCoordinator();
    error UnknownProject(bytes32 projectId);
    error RegistryBindingMismatch(bytes32 projectId);
    error ProjectNotCompleted(bytes32 projectId, IMilestoneEscrow.ProjectState state);
    error CredentialNonTransferable();

    constructor(IReviewCoordinator coordinator_) ERC721("TrustLaunch Project Completion", "TLPC") {
        if (address(coordinator_).code.length == 0) revert InvalidCoordinator();
        IProjectRegistry registry_ = coordinator_.REGISTRY();
        if (address(registry_).code.length == 0) revert InvalidCoordinator();
        coordinator = coordinator_;
        registry = registry_;
    }

    /// @notice Mint the credential to the project's creator. Anyone may call and pay gas; the recipient is
    /// always the creator recorded by the escrow. A second call for the same project reverts with
    /// ERC721InvalidSender(address(0)) from ERC721._mint.
    /// @dev All external calls are to view functions (STATICCALL). Mint uses _mint, not _safeMint, so no
    /// receiver callback runs and a contract creator cannot re-enter during issuance.
    function issue(bytes32 projectId) external returns (uint256 tokenId) {
        address escrowAddress = registry.escrowOf(projectId);
        if (escrowAddress == address(0)) revert UnknownProject(projectId);
        if (registry.projectOf(escrowAddress) != projectId) revert RegistryBindingMismatch(projectId);

        IMilestoneEscrow escrow = IMilestoneEscrow(escrowAddress);
        IMilestoneEscrow.ProjectState state = escrow.state();
        if (state != IMilestoneEscrow.ProjectState.Completed) revert ProjectNotCompleted(projectId, state);

        Credential memory credential = Credential({
            projectId: projectId,
            escrow: escrowAddress,
            creator: escrow.CREATOR(),
            fundingGoal: SafeCast.toUint128(escrow.GOAL()),
            milestoneCount: SafeCast.toUint32(escrow.milestoneCount()),
            issuedAtBlock: SafeCast.toUint64(block.number)
        });

        tokenId = tokenIdFor(projectId);
        _credentials[tokenId] = credential;
        _mint(credential.creator, tokenId);
        emit Locked(tokenId);
        emit CredentialIssued(
            tokenId,
            projectId,
            credential.creator,
            credential.escrow,
            credential.fundingGoal,
            credential.milestoneCount,
            credential.issuedAtBlock
        );
    }

    /// @notice Deterministic token ID; the registry address in the preimage separates registries and chains.
    function tokenIdFor(bytes32 projectId) public view returns (uint256) {
        return uint256(keccak256(abi.encode(block.chainid, address(registry), projectId)));
    }

    function isIssued(bytes32 projectId) external view returns (bool) {
        return _ownerOf(tokenIdFor(projectId)) != address(0);
    }

    /// @notice Snapshot taken at issuance; reverts for a token that does not exist.
    function credentialOf(uint256 tokenId) external view returns (Credential memory) {
        _requireOwned(tokenId);
        return _credentials[tokenId];
    }

    /// @inheritdoc IERC5192
    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    function supportsInterface(bytes4 interfaceId) public view override returns (bool) {
        return interfaceId == type(IERC5192).interfaceId || super.supportsInterface(interfaceId);
    }

    /// @notice Inline JSON (utf8 data URI, no Base64). Every value is an address, hex word or decimal number,
    /// so no JSON escaping is needed; the registry's user-supplied metadataURI is deliberately not embedded.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        Credential memory c = _credentials[tokenId];
        string memory head = string.concat(
            'data:application/json;utf8,{"name":"TrustLaunch Project Completion","description":"',
            "Proves that every milestone of this project was approved by a randomly drawn reviewer and passed ",
            "the public challenge window in the TrustLaunch v3 registry. It does not prove quality: check ",
            'fundingGoal (raw units, 6 decimals) and milestoneCount for scale.","registry":"',
            Strings.toHexString(address(registry)),
            '","projectId":"',
            Strings.toHexString(uint256(c.projectId), 32),
            '","escrow":"',
            Strings.toHexString(c.escrow)
        );
        return string.concat(
            head,
            '","creator":"',
            Strings.toHexString(c.creator),
            '","fundingGoal":"',
            Strings.toString(c.fundingGoal),
            '","milestoneCount":"',
            Strings.toString(c.milestoneCount),
            '","issuedAtBlock":"',
            Strings.toString(c.issuedAtBlock),
            '"}'
        );
    }

    /// @dev Credentials cannot be approved or moved by anyone. The three-argument safeTransferFrom in
    /// OpenZeppelin 5.7.0 is not virtual; it forwards to the four-argument overload below and reverts there.
    function approve(address, uint256) public pure override {
        revert CredentialNonTransferable();
    }

    function setApprovalForAll(address, bool) public pure override {
        revert CredentialNonTransferable();
    }

    function transferFrom(address, address, uint256) public pure override {
        revert CredentialNonTransferable();
    }

    function safeTransferFrom(address, address, uint256, bytes memory) public pure override {
        revert CredentialNonTransferable();
    }
}
