// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../src/interfaces/IERC20.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";

interface RegistryVm {
    function envAddress(string calldata name) external returns (address);
    function envUint(string calldata name) external returns (uint256);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

/// @notice Deploys only the Phase 2 Registry using an already deployed funding token.
/// @dev The browser/metadata/indexer deployment remains separate from this contract broadcast.
contract DeployProjectRegistry {
    RegistryVm private constant vm = RegistryVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    error WrongChain(uint256 expected, uint256 actual);
    error InvalidFundingToken(address token);

    function run() external returns (ProjectRegistry registry) {
        uint256 expectedChainId = vm.envOr("EXPECTED_CHAIN_ID", uint256(11_155_111));
        if (block.chainid != expectedChainId) revert WrongChain(expectedChainId, block.chainid);

        address token = vm.envAddress("FUNDING_TOKEN_ADDRESS");
        if (token == address(0) || token.code.length == 0) revert InvalidFundingToken(token);

        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(privateKey);
        registry = new ProjectRegistry(IERC20(token));
        vm.stopBroadcast();
    }
}
