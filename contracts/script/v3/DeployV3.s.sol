// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import {AppealCourt} from "../../src/v3/AppealCourt.sol";
import {CredentialNFT} from "../../src/v3/CredentialNFT.sol";
import {IProjectRegistry} from "../../src/v3/interfaces/IProjectRegistry.sol";
import {ProjectRegistry} from "../../src/v3/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../src/v3/ReviewCoordinator.sol";
import {ReviewerPool} from "../../src/v3/ReviewerPool.sol";

interface DeployVm {
    function computeCreateAddress(address deployer, uint256 nonce) external pure returns (address);
    function envAddress(string calldata name) external view returns (address);
    function envUint(string calldata name) external view returns (uint256);
    function getNonce(address account) external view returns (uint64);
    function rpc(string calldata method, string calldata params) external returns (bytes memory);
    function startBroadcast(address signer) external;
    function stopBroadcast() external;
}

/// @notice DRAFT, for a local Anvil node or a local Anvil fork only. The tool the Owner signs with comes later.
/// @dev Five transactions from one wallet. The first four contracts store each other's address before it exists, so
/// the addresses are computed from the wallet's nonce. A foreign transaction in between shifts them; the
/// constructor of ProjectRegistry then reverts, and without a registry no project money can enter the system.
///
///   FOUNDRY_PROFILE=v3 FUNDING_TOKEN=0x… VRF_WRAPPER=0x… DEPLOYER=0x… EXPECTED_NONCE=… \
///     forge script script/v3/DeployV3.s.sol:DeployV3 --rpc-url http://127.0.0.1:<port> --unlocked --broadcast --slow
contract DeployV3 {
    DeployVm internal constant vm = DeployVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    /// @dev Forge calls `run` only on contracts that carry this flag.
    bool public constant IS_SCRIPT = true;

    struct Deployment {
        ReviewerPool pool;
        ReviewCoordinator coordinator;
        AppealCourt court;
        ProjectRegistry registry;
        CredentialNFT credential;
    }

    error NotALocalNode();
    error MissingCode(address target);
    error UnexpectedNonce(uint256 expected, uint256 actual);
    error UnexpectedAddress(address expected, address actual);

    function run() external returns (Deployment memory) {
        // A fork of Sepolia has Sepolia's chain id, so the chain id cannot tell a rehearsal from the real network.
        if (!_isAnvil(vm.rpc("web3_clientVersion", "[]"))) revert NotALocalNode();
        return deploy(
            IERC20(vm.envAddress("FUNDING_TOKEN")),
            vm.envAddress("VRF_WRAPPER"),
            vm.envAddress("DEPLOYER"),
            vm.envUint("EXPECTED_NONCE")
        );
    }

    /// @param expectedNonce The nonce the operator saw when the addresses were announced.
    function deploy(IERC20 token, address wrapper, address deployer, uint256 expectedNonce)
        public
        returns (Deployment memory d)
    {
        if (address(token).code.length == 0) revert MissingCode(address(token));
        if (wrapper.code.length == 0) revert MissingCode(wrapper);
        uint256 nonce = vm.getNonce(deployer);
        if (nonce != expectedNonce) revert UnexpectedNonce(expectedNonce, nonce);

        address coordinatorAt = vm.computeCreateAddress(deployer, nonce + 1);
        address courtAt = vm.computeCreateAddress(deployer, nonce + 2);
        address registryAt = vm.computeCreateAddress(deployer, nonce + 3);

        vm.startBroadcast(deployer);
        d.pool = new ReviewerPool(token, wrapper, coordinatorAt, courtAt);
        d.coordinator = new ReviewCoordinator(d.pool, IProjectRegistry(registryAt), courtAt);
        d.court = new AppealCourt(d.pool, d.coordinator);
        d.registry = new ProjectRegistry(token, wrapper, d.pool, d.coordinator, d.court);
        d.credential = new CredentialNFT(d.coordinator);
        vm.stopBroadcast();

        // The registry has already checked every binding; this only proves that the announced address is the real one.
        if (address(d.registry) != registryAt) revert UnexpectedAddress(registryAt, address(d.registry));
    }

    function _isAnvil(bytes memory clientVersion) internal pure returns (bool) {
        bytes memory name = "anvil/";
        for (uint256 i = 0; i + name.length <= clientVersion.length; ++i) {
            bool same = true;
            for (uint256 j = 0; j < name.length && same; ++j) {
                same = clientVersion[i + j] == name[j];
            }
            if (same) return true;
        }
        return false;
    }
}
