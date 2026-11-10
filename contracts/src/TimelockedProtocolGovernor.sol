// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {Governor} from "@openzeppelin/contracts/governance/Governor.sol";
import {GovernorSettings} from "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import {GovernorCountingSimple} from "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import {GovernorVotes} from "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import {
    GovernorVotesQuorumFraction
} from "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import {GovernorTimelockControl} from "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {IERC5805} from "@openzeppelin/contracts/interfaces/IERC5805.sol";
import {SandboxGovernanceConfig} from "./SandboxGovernanceConfig.sol";

/// @notice Local P5-06 Governor; only one bounded display-setting call on its immutable sandbox may execute.
/// @dev Reuses the same OZ voting modules as P5-05. Does not inherit/unlock the final voting-only Governor.
contract TimelockedProtocolGovernor is
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotesQuorumFraction,
    GovernorTimelockControl
{
    SandboxGovernanceConfig public immutable sandbox;

    error InvalidBinding();
    error InvalidVotingSource();
    error InvalidLocalSettings();
    error InvalidSandboxOperation();
    error AdministrationDisabled();

    constructor(
        IVotes asset,
        TimelockController controller,
        SandboxGovernanceConfig config,
        uint48 delayBlocks,
        uint32 periodBlocks,
        uint256 threshold,
        uint256 quorumPercent
    )
        Governor("TrustLaunch Sandbox Voting")
        GovernorSettings(delayBlocks, periodBlocks, threshold)
        GovernorVotes(_validateSource(asset))
        GovernorVotesQuorumFraction(quorumPercent)
        GovernorTimelockControl(controller)
    {
        if (address(controller).code.length == 0 || address(config).code.length == 0) revert InvalidBinding();
        if (config.timelock() != address(controller) || controller.getMinDelay() == 0) revert InvalidBinding();
        if (delayBlocks == 0 || quorumPercent == 0) revert InvalidLocalSettings();
        sandbox = config;
    }

    function _validateSource(IVotes asset) private view returns (IVotes) {
        if (address(asset).code.length == 0) revert InvalidVotingSource();
        IERC5805 source = IERC5805(address(asset));
        try source.clock() returns (uint48 current) {
            if (current != block.number) revert InvalidVotingSource();
        } catch {
            revert InvalidVotingSource();
        }
        try source.CLOCK_MODE() returns (string memory mode) {
            if (keccak256(bytes(mode)) != keccak256("mode=blocknumber&from=default")) revert InvalidVotingSource();
        } catch {
            revert InvalidVotingSource();
        }
        return asset;
    }

    function _validateOperation(address[] memory targets, uint256[] memory values, bytes[] memory payloads)
        private
        view
    {
        if (targets.length != 1 || values.length != 1 || payloads.length != 1) revert InvalidSandboxOperation();
        bytes memory data = payloads[0];
        if (
            targets[0] != address(sandbox) || values[0] != 0 || data.length != 36
                || bytes4(data) != SandboxGovernanceConfig.setDisplayPageSize.selector
        ) revert InvalidSandboxOperation();
        uint256 pageSize;
        // Exact 36-byte ABI payload checked above: selector followed by exactly one uint256 word.
        assembly ("memory-safe") { pageSize := mload(add(data, 36)) }
        if (pageSize < sandbox.MIN_PAGE_SIZE() || pageSize > sandbox.MAX_PAGE_SIZE()) revert InvalidSandboxOperation();
    }

    function _propose(
        address[] memory t,
        uint256[] memory v,
        bytes[] memory d,
        string memory description,
        address proposer
    ) internal override returns (uint256) {
        _validateOperation(t, v, d);
        return super._propose(t, v, d, description, proposer);
    }

    function queue(address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        public
        override
        returns (uint256)
    {
        _validateOperation(t, v, d);
        return super.queue(t, v, d, hash);
    }

    function execute(address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        public
        payable
        override
        returns (uint256)
    {
        if (msg.value != 0) revert InvalidSandboxOperation();
        _validateOperation(t, v, d);
        return super.execute(t, v, d, hash);
    }

    function _queueOperations(uint256 id, address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        internal
        override(Governor, GovernorTimelockControl)
        returns (uint48)
    {
        _validateOperation(t, v, d);
        if (id != getProposalId(t, v, d, hash)) revert InvalidSandboxOperation();
        _validateStateBitmap(id, _encodeStateBitmap(ProposalState.Succeeded));
        return super._queueOperations(id, t, v, d, hash);
    }

    function _executeOperations(uint256 id, address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        internal
        override(Governor, GovernorTimelockControl)
    {
        if (msg.value != 0) revert InvalidSandboxOperation();
        _validateOperation(t, v, d);
        if (id != getProposalId(t, v, d, hash)) revert InvalidSandboxOperation();
        // Governor.execute marks its private proposal core executed immediately before this hook.
        _validateStateBitmap(id, _encodeStateBitmap(ProposalState.Executed));
        super._executeOperations(id, t, v, d, hash);
    }

    // Freeze settings, quorum and timelock binding; even a timelock caller cannot use administrative endpoints.
    function _checkGovernance() internal pure override {
        revert AdministrationDisabled();
    }

    function relay(address, uint256, bytes calldata) public payable override {
        revert AdministrationDisabled();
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

    function quorum(uint256 point) public view override(Governor, GovernorVotesQuorumFraction) returns (uint256) {
        return super.quorum(point);
    }

    function state(uint256 id) public view override(Governor, GovernorTimelockControl) returns (ProposalState) {
        return super.state(id);
    }

    function proposalNeedsQueuing(uint256 id) public view override(Governor, GovernorTimelockControl) returns (bool) {
        return super.proposalNeedsQueuing(id);
    }

    function _cancel(address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        internal
        override(Governor, GovernorTimelockControl)
        returns (uint256)
    {
        return super._cancel(t, v, d, hash);
    }

    function _executor() internal view override(Governor, GovernorTimelockControl) returns (address) {
        return super._executor();
    }
}
