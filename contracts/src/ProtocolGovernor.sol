// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {Governor} from "@openzeppelin/contracts/governance/Governor.sol";
import {GovernorSettings} from "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import {GovernorCountingSimple} from "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import {GovernorVotes} from "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import {
    GovernorVotesQuorumFraction
} from "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {IERC5805} from "@openzeppelin/contracts/interfaces/IERC5805.sol";

/// @notice P5-05 voting-only Governor. Successful proposals cannot execute or confer financial authority.
/// @dev Use an explicitly reviewed protocol voting source, not an automatic binding to a project utility token.
///      Constructor settings are local-test configuration, not approved production governance policy.
contract ProtocolGovernor is Governor, GovernorSettings, GovernorCountingSimple, GovernorVotesQuorumFraction {
    error InvalidVotingAsset();
    error UnsupportedVotingClock();
    error InvalidVotingDelay();
    error InvalidQuorum();
    error GovernanceExecutionDisabled();
    error GovernanceDepositsDisabled();

    constructor(
        IVotes protocolVotingAsset,
        uint48 initialVotingDelay,
        uint32 initialVotingPeriod,
        uint256 initialProposalThreshold,
        uint256 initialQuorumNumerator
    )
        Governor("TrustLaunch Protocol Voting")
        GovernorSettings(initialVotingDelay, initialVotingPeriod, initialProposalThreshold)
        GovernorVotes(_validateVotingAsset(protocolVotingAsset))
        GovernorVotesQuorumFraction(initialQuorumNumerator)
    {
        if (initialVotingDelay == 0) revert InvalidVotingDelay();
        if (initialQuorumNumerator == 0) revert InvalidQuorum();
    }

    // Base quorum initialization calls clock(), so validate before GovernorVotes binds the source.
    function _validateVotingAsset(IVotes protocolVotingAsset) private view returns (IVotes) {
        if (address(protocolVotingAsset).code.length == 0) revert InvalidVotingAsset();
        // Do not silently accept GovernorVotes' legacy clock fallback or a timestamp-based source.
        IERC5805 source = IERC5805(address(protocolVotingAsset));
        try source.clock() returns (uint48 sourceClock) {
            if (sourceClock != block.number) revert UnsupportedVotingClock();
        } catch {
            revert UnsupportedVotingClock();
        }
        try source.CLOCK_MODE() returns (string memory mode) {
            if (keccak256(bytes(mode)) != keccak256("mode=blocknumber&from=default")) {
                revert UnsupportedVotingClock();
            }
        } catch {
            revert UnsupportedVotingClock();
        }
        return protocolVotingAsset;
    }

    function votingDelay() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.votingDelay();
    }

    function votingPeriod() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.votingPeriod();
    }

    function proposalThreshold() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.proposalThreshold();
    }

    function quorum(uint256 timepoint) public view override(Governor, GovernorVotesQuorumFraction) returns (uint256) {
        return super.quorum(timepoint);
    }

    /// @dev Deny all onlyGovernance entry points, including settings/quorum mutation and inherited relay access.
    function _checkGovernance() internal pure override {
        revert GovernanceExecutionDisabled();
    }

    function queue(address[] memory, uint256[] memory, bytes[] memory, bytes32) public pure override returns (uint256) {
        revert GovernanceExecutionDisabled();
    }

    function execute(address[] memory, uint256[] memory, bytes[] memory, bytes32)
        public
        payable
        override
        returns (uint256)
    {
        revert GovernanceExecutionDisabled();
    }

    function relay(address, uint256, bytes calldata) public payable override {
        revert GovernanceExecutionDisabled();
    }

    // No alternate internal queue/execute path can reach the base Governor's arbitrary external calls.
    function _queueOperations(uint256, address[] memory, uint256[] memory, bytes[] memory, bytes32)
        internal
        pure
        override
        returns (uint48)
    {
        revert GovernanceExecutionDisabled();
    }

    function _executeOperations(uint256, address[] memory, uint256[] memory, bytes[] memory, bytes32)
        internal
        pure
        override
    {
        revert GovernanceExecutionDisabled();
    }

    receive() external payable override {
        revert GovernanceDepositsDisabled();
    }

    function onERC721Received(address, address, uint256, bytes memory) public pure override returns (bytes4) {
        revert GovernanceDepositsDisabled();
    }

    function onERC1155Received(address, address, uint256, uint256, bytes memory) public pure override returns (bytes4) {
        revert GovernanceDepositsDisabled();
    }

    function onERC1155BatchReceived(address, address, uint256[] memory, uint256[] memory, bytes memory)
        public
        pure
        override
        returns (bytes4)
    {
        revert GovernanceDepositsDisabled();
    }
}
