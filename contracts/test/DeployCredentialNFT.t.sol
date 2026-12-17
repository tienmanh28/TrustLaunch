// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {DeployCredentialNFT} from "../script/DeployCredentialNFT.s.sol";
import {CredentialNFT} from "../src/CredentialNFT.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

interface CredentialDeploymentVm {
    function setEnv(string calldata name, string calldata value) external;
    function toString(uint256 value) external pure returns (string memory);
    function toString(address value) external pure returns (string memory);
    function chainId(uint256 newChainId) external;
}

/// @dev Exposes the env reader with names only this suite sets (vm.setEnv is shared by parallel suites).
contract DeployCredentialNFTHarness is DeployCredentialNFT {
    function runWithTestEnv() external returns (CredentialNFT credential) {
        credential = _runFromEnv(
            "DEPLOY_CREDENTIAL_NFT_TEST_EXPECTED_CHAIN_ID",
            "DEPLOY_CREDENTIAL_NFT_TEST_REVIEW_COORDINATOR_ADDRESS",
            "DEPLOY_CREDENTIAL_NFT_TEST_EXPECTED_DEPLOYER_ADDRESS"
        );
    }
}

contract DeployCredentialNFTTest is TestBase {
    CredentialDeploymentVm private constant deploymentVm =
        CredentialDeploymentVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant DEPLOYER = address(0xD00D);
    ReviewCoordinator internal coordinator;
    DeployCredentialNFTHarness internal script;

    function setUp() public {
        coordinator = new ReviewCoordinator(new ProjectRegistry(new MockUSDC(1_000_000)));
        script = new DeployCredentialNFTHarness();
    }

    function _env(uint256 chainId, address coordinatorAddress, address deployer) internal {
        deploymentVm.setEnv("DEPLOY_CREDENTIAL_NFT_TEST_EXPECTED_CHAIN_ID", deploymentVm.toString(chainId));
        deploymentVm.setEnv(
            "DEPLOY_CREDENTIAL_NFT_TEST_REVIEW_COORDINATOR_ADDRESS", deploymentVm.toString(coordinatorAddress)
        );
        deploymentVm.setEnv("DEPLOY_CREDENTIAL_NFT_TEST_EXPECTED_DEPLOYER_ADDRESS", deploymentVm.toString(deployer));
    }

    /// @dev The only test that touches process env, under names no other suite sets; all others call deploy().
    function testRunReadsEnvAndDeploysOneCredentialFromTheExpectedDeployer() public {
        _env(block.chainid, address(coordinator), DEPLOYER);
        CredentialNFT credential = script.runWithTestEnv();
        assertEq(address(credential.coordinator()), address(coordinator));
        assertEq(address(credential.registry()), address(coordinator.registry()));
        // CREATE from the broadcast signer at its first nonce: the address is the deployer's, not the script's.
        address expected =
            address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xd6), bytes1(0x94), DEPLOYER, bytes1(0x80))))));
        assertEq(address(credential), expected);
    }

    function testRejectsChainMismatch() public {
        vm.expectRevert(DeployCredentialNFT.InvalidDeploymentInput.selector);
        script.deploy(11_155_111, address(coordinator), DEPLOYER); // test chain is 31337
    }

    function testRejectsCodelessCoordinator() public {
        vm.expectRevert(DeployCredentialNFT.InvalidDeploymentInput.selector);
        script.deploy(block.chainid, address(0xC0DE), DEPLOYER);
    }

    function testRejectsZeroDeployer() public {
        vm.expectRevert(DeployCredentialNFT.InvalidDeploymentInput.selector);
        script.deploy(block.chainid, address(coordinator), address(0));
    }

    function testOnSepoliaAnyCoordinatorOtherThanThePinnedOneIsRefused() public {
        deploymentVm.chainId(11_155_111); // this test's EVM only
        // A coordinator with code but not the pinned Phase 3 address is refused before any broadcast.
        vm.expectRevert(DeployCredentialNFT.InvalidDeploymentInput.selector);
        script.deploy(11_155_111, address(coordinator), DEPLOYER);
    }

    function testSepoliaPinsMatchPhase3Records() public view {
        assertEq(script.SEPOLIA_COORDINATOR(), 0x7526bDd1F33f98fb30FA60eaeA404A2023713555);
        assertEq(script.SEPOLIA_REGISTRY(), 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547);
    }
}
