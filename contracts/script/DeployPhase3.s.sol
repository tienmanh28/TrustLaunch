// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../src/interfaces/IERC20.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";

interface Phase3Vm {
    function envAddress(string calldata name) external returns (address);
    function envUint(string calldata name) external returns (uint256);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
    function addr(uint256 privateKey) external returns (address);
    function setEnv(string calldata name, string calldata value) external;
    function toString(address value) external pure returns (string memory);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

/// @notice Preparation tooling. Forge script simulates unless separately invoked with broadcast.
contract DeployPhase3 {
    Phase3Vm private constant vm = Phase3Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant SEPOLIA_TOKEN = 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609;

    error InvalidDeploymentInput();
    error InvalidPostDeployment();

    event DeploymentPrepared(
        address indexed registry,
        address indexed coordinator,
        address indexed staking,
        address token,
        bytes32 policyHash
    );

    function run() public returns (ReviewCoordinator coordinator) {
        uint256 expectedChain = vm.envOr("EXPECTED_CHAIN_ID", uint256(11_155_111));
        if (block.chainid != expectedChain || (expectedChain != 11_155_111 && expectedChain != 31337)) {
            revert InvalidDeploymentInput();
        }
        address tokenAddress = vm.envAddress("FUNDING_TOKEN_ADDRESS");
        if (tokenAddress.code.length == 0) revert InvalidDeploymentInput();
        if (expectedChain == 11_155_111 && tokenAddress != SEPOLIA_TOKEN) {
            revert InvalidDeploymentInput();
        }
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        address expectedDeployer = vm.envAddress("EXPECTED_DEPLOYER_ADDRESS");
        if (expectedDeployer == address(0) || vm.addr(privateKey) != expectedDeployer) revert InvalidDeploymentInput();

        vm.startBroadcast(privateKey);
        ProjectRegistry registry = new ProjectRegistry(IERC20(tokenAddress));
        coordinator = new ReviewCoordinator(registry);
        vm.stopBroadcast();
        address registryAddress = address(registry);
        if (registry.projectCount() != 0 || address(registry.fundingToken()) != tokenAddress) {
            revert InvalidPostDeployment();
        }
        ReviewerStaking staking = coordinator.staking();
        if (
            address(coordinator.registry()) != registryAddress || address(coordinator.token()) != tokenAddress
                || address(staking).code.length == 0 || address(staking.token()) != tokenAddress
                || staking.coordinator() != address(coordinator) || staking.MINIMUM_STAKE() != 100e6
                || staking.BOND_PER_REVIEW() != 100e6 || staking.INACTIVITY_SLASH() != 10e6
                || staking.WITHDRAWAL_DELAY() != 172800 || staking.MAX_CONCURRENT_REVIEWS() != 4
                || coordinator.REWARD_PER_REVIEW() != 10e6 || coordinator.ACCEPTANCE_TIMEOUT() != 86400
                || coordinator.MINIMUM_REVIEW_TIME() != 86400 || coordinator.REVIEW_PERIOD() != 172800
                || coordinator.RETRY_PERIOD() != 172800
        ) revert InvalidPostDeployment();
        bytes32 expectedPolicy = keccak256(
            bytes.concat(
                abi.encode(block.chainid, address(coordinator), address(staking), registryAddress, tokenAddress),
                abi.encode(uint256(100e6), uint256(100e6), uint256(10e6), uint256(10e6), uint256(172800)),
                abi.encode(uint256(86400), uint256(86400), uint256(4), uint256(172800), uint256(172800))
            )
        );
        if (coordinator.policyHash() != expectedPolicy) revert InvalidPostDeployment();
        emit DeploymentPrepared(registryAddress, address(coordinator), address(staking), tokenAddress, expectedPolicy);
    }

    /// @dev Disposable offline EVM fixture only; no real wallet or public RPC required.
    /// Never invoke this entry point with broadcast. Mock fixtures exist only in simulation.
    function runLocalRehearsal() external returns (ReviewCoordinator coordinator) {
        if (block.chainid != 31337) revert InvalidDeploymentInput();
        MockUSDC token = new MockUSDC(0);
        vm.setEnv("EXPECTED_CHAIN_ID", "31337");
        vm.setEnv("FUNDING_TOKEN_ADDRESS", vm.toString(address(token)));
        // Public dummy key 1 is solely a local simulation fixture, never a funded role.
        vm.setEnv("PRIVATE_KEY", "1");
        vm.setEnv("EXPECTED_DEPLOYER_ADDRESS", vm.toString(vm.addr(1)));
        coordinator = run();
        _rehearseProject(coordinator, coordinator.registry(), token);
    }

    function _rehearseProject(ReviewCoordinator coordinator, ProjectRegistry registry, MockUSDC token) private {
        MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](1);
        milestones[0] =
            MilestoneEscrow.MilestoneInput(1e6, uint64(block.timestamp + 15 days), keccak256("local criterion"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput({
            slug: "phase3-local-rehearsal",
            metadataHash: keccak256("local metadata"),
            metadataURI: "https://example.invalid/local-only",
            reviewer: address(coordinator),
            fundingGoal: 1e6,
            fundingDeadline: uint64(block.timestamp + 7 days),
            reviewPeriod: 172800,
            retryPeriod: 172800,
            milestones: milestones
        });
        (bytes32 id, address escrow) = registry.createProject(input);
        token.faucet();
        token.approve(address(coordinator), 20e6);
        _expectActivationRevert(MilestoneEscrow(escrow), MilestoneEscrow.FundingGoalNotReached.selector);
        coordinator.registerProject(id);
        ReviewCoordinator.Project memory project = coordinator.getProject(id);
        if (
            !project.exists || project.available != 20e6 || project.reserved != 0 || project.escrow != escrow
                || MilestoneEscrow(escrow).reviewer() != address(coordinator)
                || registry.projectIdByEscrow(escrow) != id
        ) revert InvalidPostDeployment();
        _expectActivationRevert(MilestoneEscrow(escrow), MilestoneEscrow.FundingGoalNotReached.selector);
        token.approve(escrow, 1e6);
        MilestoneEscrow(escrow).contribute(1e6);
        MilestoneEscrow(escrow).activateProject();
        if (MilestoneEscrow(escrow).projectState() != MilestoneEscrow.ProjectState.Active) {
            revert InvalidPostDeployment();
        }
        // Not enrolled: v2 already refuses the contribution, so no token can enter and activation stays closed.
        input.slug = "phase3-local-unenrolled";
        (, address blocked) = registry.createProject(input);
        token.approve(blocked, 1e6);
        (bool accepted, bytes memory reason) = blocked.call(abi.encodeCall(MilestoneEscrow.contribute, (uint256(1e6))));
        if (
            accepted || reason.length != 4 || bytes4(reason) != MilestoneEscrow.EnrollmentRequired.selector
                || token.balanceOf(blocked) != 0
        ) revert InvalidPostDeployment();
        _expectActivationRevert(MilestoneEscrow(blocked), MilestoneEscrow.FundingGoalNotReached.selector);
        // Legacy EOA reviewer path on the same clean Registry.
        input.slug = "phase2-local-legacy";
        input.reviewer = address(0xbeef);
        (, address legacy) = registry.createProject(input);
        token.approve(legacy, 1e6);
        MilestoneEscrow(legacy).contribute(1e6);
        MilestoneEscrow(legacy).activateProject();
        if (
            MilestoneEscrow(legacy).enrollmentRegistry() != address(0)
                || MilestoneEscrow(legacy).projectState() != MilestoneEscrow.ProjectState.Active
        ) {
            revert InvalidPostDeployment();
        }
    }

    function _expectActivationRevert(MilestoneEscrow escrow, bytes4 expected) private {
        (bool ok, bytes memory result) = address(escrow).call(abi.encodeCall(MilestoneEscrow.activateProject, ()));
        if (
            ok || result.length != 4 || bytes4(result) != expected
                || escrow.projectState() != MilestoneEscrow.ProjectState.Funding
                || escrow.getMilestone(0).state != MilestoneEscrow.MilestoneState.Pending
        ) {
            revert InvalidPostDeployment();
        }
    }
}
