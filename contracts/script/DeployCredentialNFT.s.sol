// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {CredentialNFT} from "../src/CredentialNFT.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";

interface CredentialDeployVm {
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
    function envAddress(string calldata name) external returns (address);
    function startBroadcast(address signer) external;
    function stopBroadcast() external;
}

/// @notice Deploys exactly one CredentialNFT bound to the Phase 3 ReviewCoordinator; sends no other transaction.
/// @dev Forge script simulates unless separately invoked with --broadcast. No key is read here: the signer is
/// chosen on the command line (e.g. --browser for MetaMask, --ledger, --account) and must be
/// EXPECTED_DEPLOYER_ADDRESS, otherwise forge has no wallet for the broadcast. The checks after stopBroadcast
/// are local reads, not transactions.
contract DeployCredentialNFT {
    CredentialDeployVm private constant vm =
        CredentialDeployVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    /// @notice Phase 3 deployment records (frontend/src/blockchain/phase3Deployment.json).
    address public constant SEPOLIA_COORDINATOR = 0x7526bDd1F33f98fb30FA60eaeA404A2023713555;
    address public constant SEPOLIA_REGISTRY = 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547;

    error InvalidDeploymentInput();
    error InvalidPostDeployment();

    event CredentialNFTDeployed(
        address indexed credential, address indexed coordinator, address indexed registry, address deployer
    );

    /// @notice Reads EXPECTED_CHAIN_ID (default 11155111), REVIEW_COORDINATOR_ADDRESS and EXPECTED_DEPLOYER_ADDRESS.
    function run() public returns (CredentialNFT credential) {
        credential = _runFromEnv("EXPECTED_CHAIN_ID", "REVIEW_COORDINATOR_ADDRESS", "EXPECTED_DEPLOYER_ADDRESS");
    }

    /// @dev Env names are parameters so tests can use names no other suite touches: forge runs suites in
    /// parallel in one process and vm.setEnv is process-wide.
    function _runFromEnv(string memory chainIdVar, string memory coordinatorVar, string memory deployerVar)
        internal
        returns (CredentialNFT credential)
    {
        credential = deploy(
            vm.envOr(chainIdVar, uint256(11_155_111)), vm.envAddress(coordinatorVar), vm.envAddress(deployerVar)
        );
    }

    /// @dev Same checks as run(), without process environment (tests run in parallel and share it).
    function deploy(uint256 expectedChain, address coordinatorAddress, address deployer)
        public
        returns (CredentialNFT credential)
    {
        if (block.chainid != expectedChain || (expectedChain != 11_155_111 && expectedChain != 31337)) {
            revert InvalidDeploymentInput();
        }
        if (coordinatorAddress.code.length == 0) revert InvalidDeploymentInput();
        if (expectedChain == 11_155_111 && coordinatorAddress != SEPOLIA_COORDINATOR) revert InvalidDeploymentInput();
        address registryAddress = address(ReviewCoordinator(coordinatorAddress).registry());
        if (expectedChain == 11_155_111 && registryAddress != SEPOLIA_REGISTRY) revert InvalidDeploymentInput();
        if (deployer == address(0)) revert InvalidDeploymentInput();

        vm.startBroadcast(deployer);
        credential = new CredentialNFT(ReviewCoordinator(coordinatorAddress));
        vm.stopBroadcast();

        if (
            address(credential.coordinator()) != coordinatorAddress || address(credential.registry()) != registryAddress
                || keccak256(bytes(credential.name())) != keccak256("TrustLaunch Project Completion")
                || keccak256(bytes(credential.symbol())) != keccak256("TLPC")
                || !credential.supportsInterface(0xb45a3c0e)
        ) revert InvalidPostDeployment();
        emit CredentialNFTDeployed(address(credential), coordinatorAddress, registryAddress, deployer);
    }
}
