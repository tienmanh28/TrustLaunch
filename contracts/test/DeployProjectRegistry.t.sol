// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {DeployProjectRegistry} from "../script/DeployProjectRegistry.s.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

interface DeploymentVm {
    function setEnv(string calldata name, string calldata value) external;
    function toString(uint256 value) external pure returns (string memory);
    function toString(address value) external pure returns (string memory);
    function addr(uint256 privateKey) external returns (address);
}

contract DeployProjectRegistryTest is TestBase {
    DeploymentVm private constant deploymentVm = DeploymentVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testRejectsWrongSignerBeforeBroadcast() public {
        MockUSDC token = new MockUSDC(1_000_000);
        uint256 fixtureKey = uint256(keccak256("trustlaunch-script-test-only"));
        address fixtureSigner = deploymentVm.addr(fixtureKey);
        deploymentVm.setEnv("EXPECTED_CHAIN_ID", deploymentVm.toString(block.chainid));
        deploymentVm.setEnv("FUNDING_TOKEN_ADDRESS", deploymentVm.toString(address(token)));
        deploymentVm.setEnv("PRIVATE_KEY", deploymentVm.toString(fixtureKey));
        deploymentVm.setEnv("EXPECTED_DEPLOYER_ADDRESS", deploymentVm.toString(address(0xBEEF)));

        DeployProjectRegistry script = new DeployProjectRegistry();
        vm.expectRevert(
            abi.encodeWithSelector(DeployProjectRegistry.WrongDeployer.selector, address(0xBEEF), fixtureSigner)
        );
        script.run();
    }
}
