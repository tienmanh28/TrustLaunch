// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

interface Vm {
    function addr(uint256 privateKey) external returns (address);
    function envAddress(string calldata name) external returns (address);
    function envOr(string calldata name, address defaultValue) external returns (address);
    function envOr(string calldata name, string calldata defaultValue) external returns (string memory);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
    function envUint(string calldata name) external returns (uint256);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

/// @notice Deploys the Phase 1 demo token and a two-milestone sample escrow.
/// @dev Secrets are read only through Foundry cheatcodes and are never logged.
contract DeployTrustLaunch {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    struct DeploymentConfig {
        address creator;
        address reviewer;
        uint256 initialSupply;
        uint256 fundingGoal;
        uint256 firstAllocation;
        uint64 fundingDeadline;
        uint64 firstSubmissionDeadline;
        uint64 secondSubmissionDeadline;
        uint64 reviewPeriod;
        uint64 retryPeriod;
    }

    error WrongChain(uint256 expected, uint256 actual);
    error InvalidDuration();
    error InvalidAllocation(uint256 fundingGoal, uint256 firstAllocation);
    error TimestampOverflow();

    function run() external returns (MockUSDC token, MilestoneEscrow escrow) {
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        address broadcaster = vm.addr(privateKey);
        uint256 expectedChainId = vm.envOr("EXPECTED_CHAIN_ID", uint256(31_337));
        if (block.chainid != expectedChainId) revert WrongChain(expectedChainId, block.chainid);

        DeploymentConfig memory config = _loadConfig(broadcaster);
        MilestoneEscrow.MilestoneInput[] memory milestones = _loadMilestones(config);

        vm.startBroadcast(privateKey);
        token = new MockUSDC(config.initialSupply);
        escrow = new MilestoneEscrow(
            IERC20(address(token)),
            config.creator,
            config.reviewer,
            config.fundingGoal,
            config.fundingDeadline,
            config.reviewPeriod,
            config.retryPeriod,
            milestones
        );
        vm.stopBroadcast();
    }

    function _loadConfig(address broadcaster) private returns (DeploymentConfig memory config) {
        config.creator = vm.envOr("CREATOR_ADDRESS", broadcaster);
        config.reviewer = vm.envAddress("REVIEWER_ADDRESS");
        config.initialSupply = vm.envOr("MOCK_USDC_INITIAL_SUPPLY", uint256(0));
        config.fundingGoal = vm.envOr("FUNDING_GOAL", uint256(1_000e6));
        config.firstAllocation = vm.envOr("MILESTONE_ONE_ALLOCATION", uint256(400e6));

        if (config.firstAllocation == 0 || config.firstAllocation >= config.fundingGoal) {
            revert InvalidAllocation(config.fundingGoal, config.firstAllocation);
        }

        uint256 fundingDuration = vm.envOr("FUNDING_DURATION_SECONDS", uint256(7 days));
        uint256 firstMilestoneDuration = vm.envOr("MILESTONE_ONE_DURATION_SECONDS", uint256(14 days));
        uint256 secondMilestoneDuration = vm.envOr("MILESTONE_TWO_DURATION_SECONDS", uint256(14 days));
        uint256 reviewPeriod = vm.envOr("REVIEW_PERIOD_SECONDS", uint256(2 days));
        uint256 retryPeriod = vm.envOr("RETRY_PERIOD_SECONDS", uint256(3 days));
        if (
            fundingDuration == 0 || firstMilestoneDuration == 0 || secondMilestoneDuration == 0 || reviewPeriod == 0
                || reviewPeriod > type(uint64).max || retryPeriod == 0 || retryPeriod > type(uint64).max
        ) revert InvalidDuration();

        config.fundingDeadline = _timestampAfter(block.timestamp, fundingDuration);
        config.firstSubmissionDeadline = _timestampAfter(config.fundingDeadline, firstMilestoneDuration);
        config.secondSubmissionDeadline = _timestampAfter(config.firstSubmissionDeadline, secondMilestoneDuration);
        config.reviewPeriod = uint64(reviewPeriod);
        config.retryPeriod = uint64(retryPeriod);
    }

    function _loadMilestones(DeploymentConfig memory config)
        private
        returns (MilestoneEscrow.MilestoneInput[] memory milestones)
    {
        string memory firstCriteria = vm.envOr(
            "MILESTONE_ONE_CRITERIA", string("Publish the Phase 1 technical prototype and reproducible test report")
        );
        string memory secondCriteria = vm.envOr(
            "MILESTONE_TWO_CRITERIA", string("Publish the reviewed demo walkthrough and final research summary")
        );

        milestones = new MilestoneEscrow.MilestoneInput[](2);
        milestones[0] = MilestoneEscrow.MilestoneInput({
            allocation: config.firstAllocation,
            submissionDeadline: config.firstSubmissionDeadline,
            criteriaHash: keccak256(bytes(firstCriteria))
        });
        milestones[1] = MilestoneEscrow.MilestoneInput({
            allocation: config.fundingGoal - config.firstAllocation,
            submissionDeadline: config.secondSubmissionDeadline,
            criteriaHash: keccak256(bytes(secondCriteria))
        });
    }

    function _timestampAfter(uint256 timestamp, uint256 duration) private pure returns (uint64 result) {
        uint256 value = timestamp + duration;
        if (value > type(uint64).max) revert TimestampOverflow();
        result = uint64(value);
    }
}
