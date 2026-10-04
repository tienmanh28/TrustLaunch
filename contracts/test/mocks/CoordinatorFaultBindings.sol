// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IERC20} from "../../src/interfaces/IERC20.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";

/// @dev Local-only trusted-anchor substitutes to exercise impossible downstream states.
/// Production uses the immutable, verified real Registry; matching ABI is not source trust.
contract CoordinatorFaultRegistry {
    IERC20 public immutable fundingToken;
    ProjectRegistry.Project private project;
    bytes32 public constant ID = keccak256("fault-project");
    mapping(address => bytes32) public projectIdByEscrow;

    constructor(IERC20 t) {
        fundingToken = t;
    }

    function bind(address creator, address escrow) external {
        project = ProjectRegistry.Project(creator, escrow, keccak256("slug"), keccak256("meta"), "ipfs://meta");
        projectIdByEscrow[escrow] = ID;
    }

    function getProject(bytes32 id) external view returns (ProjectRegistry.Project memory) {
        require(id == ID);
        return project;
    }
}

contract CoordinatorFaultEscrow {
    IERC20 public immutable fundingToken;
    address public immutable creator;
    address public immutable reviewer;
    uint64 public constant reviewPeriod = 48 hours;
    uint64 public constant retryPeriod = 48 hours;
    uint256 public constant currentMilestoneId = 0;
    MilestoneEscrow.ProjectState public projectState;
    MilestoneEscrow.Milestone private milestone;
    uint256 public mode;
    uint256 public forwards;
    error ForwardingFailure();

    constructor(IERC20 t, address c, address r) {
        fundingToken = t;
        creator = c;
        reviewer = r;
        milestone.criteriaHash = keccak256("criteria");
    }

    function milestoneCount() external pure returns (uint256) {
        return 1;
    }

    function getMilestone(uint256) external view returns (MilestoneEscrow.Milestone memory) {
        return milestone;
    }

    function submit() external {
        projectState = MilestoneEscrow.ProjectState.Active;
        milestone.state = MilestoneEscrow.MilestoneState.Submitted;
        milestone.evidenceHash = keccak256("evidence");
        milestone.reviewDeadline = uint64(block.timestamp + 48 hours);
    }

    function corrupt(uint8 state, uint8 count, uint8 project, bool changeDeadline) external {
        milestone.state = MilestoneEscrow.MilestoneState(state);
        milestone.rejectionCount = count;
        projectState = MilestoneEscrow.ProjectState(project);
        if (changeDeadline) milestone.reviewDeadline++;
    }

    function configure(uint256 value) external {
        mode = value;
    }

    function approveMilestone(uint256) external {
        require(msg.sender == reviewer);
        forwards++;
        if (mode == 1) revert ForwardingFailure();
        if (mode == 2) return;
        milestone.state = MilestoneEscrow.MilestoneState.Approved;
    }

    function rejectMilestone(uint256) external pure {
        revert ForwardingFailure();
    }

    function processMilestoneTimeout(uint256) external pure {
        revert ForwardingFailure();
    }
}
