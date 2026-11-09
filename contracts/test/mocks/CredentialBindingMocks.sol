// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {CredentialNFT} from "../../src/CredentialNFT.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";

/// @notice Test-only stand-ins that let a separate CredentialNFT instance see inconsistent or hostile bindings.
/// A real deployment pins the real Phase 3 ReviewCoordinator; these never stand in for it.
contract FakeCoordinator {
    address public registry;

    constructor(address registry_) {
        registry = registry_;
    }
}

contract FakeRegistry {
    mapping(bytes32 => ProjectRegistry.Project) internal projects;
    mapping(address => bytes32) public projectIdByEscrow;

    function set(bytes32 id, address creator, address escrow, bytes32 backReference) external {
        projects[id] = ProjectRegistry.Project(creator, escrow, bytes32(0), bytes32(0), "");
        projectIdByEscrow[escrow] = backReference;
    }

    function getProject(bytes32 id) external view returns (ProjectRegistry.Project memory) {
        return projects[id];
    }
}

contract FakeEscrow {
    address public reviewer;
    address public creator;
    MilestoneEscrow.ProjectState public projectState;
    uint256 internal goal;
    uint256 public milestoneCount;

    function configure(
        address reviewer_,
        address creator_,
        MilestoneEscrow.ProjectState state_,
        uint256 goal_,
        uint256 milestones_
    ) external {
        reviewer = reviewer_;
        creator = creator_;
        projectState = state_;
        goal = goal_;
        milestoneCount = milestones_;
    }

    function fundingGoal() external virtual returns (uint256) {
        return goal;
    }
}

/// @notice Tries to re-enter CredentialNFT.issue for another project from inside a getter that the
/// credential calls with STATICCALL. If the nested issue ever succeeded, the reported goal would be 999.
contract ReentrantEscrow is FakeEscrow {
    CredentialNFT public target;
    bytes32 public otherProjectId;

    function arm(CredentialNFT target_, bytes32 otherProjectId_) external {
        target = target_;
        otherProjectId = otherProjectId_;
    }

    function fundingGoal() external override returns (uint256) {
        // Bounded gas: a write under STATICCALL is an exceptional halt that consumes all gas given to the frame.
        try target.issue{gas: 5_000_000}(otherProjectId) {
            return 999;
        } catch {
            return goal;
        }
    }
}

/// @notice Contract creator whose ERC-721 receiver hook would re-enter issue() if it were ever called.
contract ReentrantCreator {
    CredentialNFT public target;
    bytes32 public projectId;
    uint256 public hookCalls;

    function arm(CredentialNFT target_, bytes32 projectId_) external {
        target = target_;
        projectId = projectId_;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external returns (bytes4) {
        ++hookCalls;
        target.issue(projectId);
        return this.onERC721Received.selector;
    }
}

/// @notice Contract creator with no ERC-721 receiver hook at all.
contract NonReceiverCreator {}
