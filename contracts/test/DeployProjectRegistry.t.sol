// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {DeployProjectRegistry} from "../script/DeployProjectRegistry.s.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";

interface DeploymentVm {
    function setEnv(string calldata name, string calldata value) external;
    function toString(uint256 value) external pure returns (string memory);
    function toString(address value) external pure returns (string memory);
    function addr(uint256 privateKey) external returns (address);
}

/// @dev Exposes the env reader with names only this suite sets (vm.setEnv is shared by parallel suites).
contract DeployProjectRegistryHarness is DeployProjectRegistry {
    function runWithTestEnv() external returns (ProjectRegistry registry) {
        registry = _runFromEnv(
            "DEPLOY_PROJECT_REGISTRY_TEST_EXPECTED_CHAIN_ID",
            "DEPLOY_PROJECT_REGISTRY_TEST_FUNDING_TOKEN_ADDRESS",
            "DEPLOY_PROJECT_REGISTRY_TEST_PRIVATE_KEY",
            "DEPLOY_PROJECT_REGISTRY_TEST_EXPECTED_DEPLOYER_ADDRESS"
        );
    }
}

contract DeployProjectRegistryTest is TestBase {
    DeploymentVm private constant deploymentVm = DeploymentVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testRejectsWrongSignerBeforeBroadcast() public {
        MockUSDC token = new MockUSDC(1_000_000);
        uint256 fixtureKey = uint256(keccak256("trustlaunch-script-test-only"));
        address fixtureSigner = deploymentVm.addr(fixtureKey);
        deploymentVm.setEnv("DEPLOY_PROJECT_REGISTRY_TEST_EXPECTED_CHAIN_ID", deploymentVm.toString(block.chainid));
        deploymentVm.setEnv("DEPLOY_PROJECT_REGISTRY_TEST_FUNDING_TOKEN_ADDRESS", deploymentVm.toString(address(token)));
        deploymentVm.setEnv("DEPLOY_PROJECT_REGISTRY_TEST_PRIVATE_KEY", deploymentVm.toString(fixtureKey));
        deploymentVm.setEnv(
            "DEPLOY_PROJECT_REGISTRY_TEST_EXPECTED_DEPLOYER_ADDRESS", deploymentVm.toString(address(0xBEEF))
        );

        DeployProjectRegistryHarness script = new DeployProjectRegistryHarness();
        vm.expectRevert(
            abi.encodeWithSelector(DeployProjectRegistry.WrongDeployer.selector, address(0xBEEF), fixtureSigner)
        );
        script.runWithTestEnv();
    }
}
