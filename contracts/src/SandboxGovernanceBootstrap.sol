// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {SandboxGovernanceConfig} from "./SandboxGovernanceConfig.sol";
import {TimelockedProtocolGovernor} from "./TimelockedProtocolGovernor.sol";

/// @notice One-shot local sandbox bootstrap. All creation and role handover happen in the constructor atomically.
/// @dev No callable deploy/admin/execute surface remains after construction. Not a production deployment script.
contract SandboxGovernanceBootstrap {
    TimelockController public immutable timelock;
    TimelockedProtocolGovernor public immutable governor;
    SandboxGovernanceConfig public immutable config;

    error InvalidDelay();
    error InvalidHandover();
    event SandboxGovernanceReady(address indexed governor, address indexed timelock, address indexed config);

    constructor(
        IVotes asset,
        uint48 delayBlocks,
        uint32 periodBlocks,
        uint256 threshold,
        uint256 quorumPercent,
        uint256 minDelaySeconds
    ) {
        if (minDelaySeconds == 0) revert InvalidDelay();
        TimelockController controller =
            new TimelockController(minDelaySeconds, new address[](0), new address[](0), address(this));
        // Config must precede Governor because both authority and Governor's allowed target are immutable.
        SandboxGovernanceConfig sandbox = new SandboxGovernanceConfig(address(controller));
        TimelockedProtocolGovernor g = new TimelockedProtocolGovernor(
            asset, controller, sandbox, delayBlocks, periodBlocks, threshold, quorumPercent
        );
        controller.grantRole(controller.PROPOSER_ROLE(), address(g));
        controller.grantRole(controller.EXECUTOR_ROLE(), address(g));
        controller.grantRole(controller.CANCELLER_ROLE(), address(g));
        _verify(controller, g, sandbox, true);
        controller.renounceRole(controller.DEFAULT_ADMIN_ROLE(), address(this));
        _verify(controller, g, sandbox, false);
        timelock = controller;
        governor = g;
        config = sandbox;
        emit SandboxGovernanceReady(address(g), address(controller), address(sandbox));
    }

    function _verify(TimelockController t, TimelockedProtocolGovernor g, SandboxGovernanceConfig s, bool bootstrapAdmin)
        private
        view
    {
        if (
            g.timelock() != address(t) || address(g.sandbox()) != address(s) || s.timelock() != address(t)
                || !t.hasRole(t.DEFAULT_ADMIN_ROLE(), address(t))
                || t.hasRole(t.DEFAULT_ADMIN_ROLE(), address(this)) != bootstrapAdmin
                || t.hasRole(t.DEFAULT_ADMIN_ROLE(), address(g)) || t.hasRole(t.DEFAULT_ADMIN_ROLE(), msg.sender)
        ) revert InvalidHandover();
        bytes32[3] memory roles = [t.PROPOSER_ROLE(), t.EXECUTOR_ROLE(), t.CANCELLER_ROLE()];
        for (uint256 i; i < roles.length; ++i) {
            if (
                !t.hasRole(roles[i], address(g)) || t.hasRole(roles[i], address(0)) || t.hasRole(roles[i], msg.sender)
                    || t.hasRole(roles[i], address(this))
            ) revert InvalidHandover();
        }
    }
}
