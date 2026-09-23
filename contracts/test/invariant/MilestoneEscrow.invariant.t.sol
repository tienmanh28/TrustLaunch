// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase, Vm} from "../TestBase.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {IERC20} from "../../src/interfaces/IERC20.sol";

contract EscrowHandler {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    MilestoneEscrow public immutable escrow;
    MockUSDC public immutable token;
    address public immutable creator;
    address public immutable reviewer;
    address[] internal contributors;

    constructor(
        MilestoneEscrow escrow_,
        MockUSDC token_,
        address creator_,
        address reviewer_,
        address[] memory contributors_
    ) {
        escrow = escrow_;
        token = token_;
        creator = creator_;
        reviewer = reviewer_;
        contributors = contributors_;
    }

    function contribute(uint256 contributorSeed, uint256 amountSeed) external {
        if (escrow.projectState() != MilestoneEscrow.ProjectState.Funding) return;
        uint256 remaining = escrow.fundingGoal() - escrow.totalContributed();
        if (remaining == 0) return;
        address contributor = contributors[contributorSeed % contributors.length];
        uint256 balance = token.balanceOf(contributor);
        uint256 maximum = remaining < balance ? remaining : balance;
        if (maximum == 0) return;
        uint256 amount = 1 + (amountSeed % maximum);
        vm.prank(contributor);
        _attempt(abi.encodeCall(MilestoneEscrow.contribute, (amount)));
    }

    function activate() external {
        _attempt(abi.encodeCall(MilestoneEscrow.activateProject, ()));
    }

    function submit(uint256 seed) external {
        uint256 milestoneId = escrow.currentMilestoneId();
        vm.prank(creator);
        _attempt(
            abi.encodeCall(
                MilestoneEscrow.submitEvidence, (milestoneId, keccak256(abi.encode(seed)), "ipfs://invariant")
            )
        );
    }

    function approve() external {
        vm.prank(reviewer);
        _attempt(abi.encodeCall(MilestoneEscrow.approveMilestone, (escrow.currentMilestoneId())));
    }

    function reject() external {
        vm.prank(reviewer);
        _attempt(abi.encodeCall(MilestoneEscrow.rejectMilestone, (escrow.currentMilestoneId())));
    }

    function finalize() external {
        _attempt(abi.encodeCall(MilestoneEscrow.finalizeMilestone, (escrow.currentMilestoneId())));
    }

    function processTimeout() external {
        _attempt(abi.encodeCall(MilestoneEscrow.processMilestoneTimeout, (escrow.currentMilestoneId())));
    }

    function fundingRefund() external {
        _attempt(abi.encodeCall(MilestoneEscrow.triggerFundingRefund, ()));
    }

    function withdrawCreator() external {
        vm.prank(creator);
        _attempt(abi.encodeCall(MilestoneEscrow.withdrawReleasedFunds, ()));
    }

    function claim(uint256 contributorSeed) external {
        address contributor = contributors[contributorSeed % contributors.length];
        vm.prank(contributor);
        _attempt(abi.encodeCall(MilestoneEscrow.claimRefund, ()));
    }

    function advanceTime(uint32 secondsSeed) external {
        vm.warp(block.timestamp + 1 + (secondsSeed % 10 days));
    }

    function _attempt(bytes memory callData) internal {
        (bool success,) = address(escrow).call(callData);
        if (success) return;
    }
}

contract MilestoneEscrowInvariantTest is TestBase {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    struct FuzzArtifactSelector {
        string artifact;
        bytes4[] selectors;
    }

    struct FuzzInterface {
        address addr;
        string[] artifacts;
    }

    uint256 internal constant UNIT = 1e6;
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant CAROL = address(0xCA401);

    MockUSDC internal token;
    MilestoneEscrow internal escrow;
    EscrowHandler internal handler;
    address[] internal invariantTargets;

    function setUp() public {
        token = new MockUSDC(3_000 * UNIT);
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](3);
        inputs[0] = MilestoneEscrow.MilestoneInput(300 * UNIT, uint64(block.timestamp + 20 days), keccak256("one"));
        inputs[1] = MilestoneEscrow.MilestoneInput(300 * UNIT, uint64(block.timestamp + 40 days), keccak256("two"));
        inputs[2] = MilestoneEscrow.MilestoneInput(400 * UNIT, uint64(block.timestamp + 60 days), keccak256("three"));
        escrow = new MilestoneEscrow(
            IERC20(address(token)),
            CREATOR,
            REVIEWER,
            1_000 * UNIT,
            uint64(block.timestamp + 10 days),
            2 days,
            3 days,
            inputs
        );

        address[] memory actors = new address[](3);
        actors[0] = ALICE;
        actors[1] = BOB;
        actors[2] = CAROL;
        for (uint256 i; i < actors.length; ++i) {
            token.transfer(actors[i], 1_000 * UNIT);
            vm.prank(actors[i]);
            token.approve(address(escrow), type(uint256).max);
        }

        handler = new EscrowHandler(escrow, token, CREATOR, REVIEWER, actors);
        invariantTargets.push(address(handler));
    }

    function targetContracts() external view returns (address[] memory) {
        return invariantTargets;
    }

    function targetSelectors() external pure returns (FuzzSelector[] memory values) {}
    function excludeSelectors() external pure returns (FuzzSelector[] memory values) {}
    function targetArtifactSelectors() external pure returns (FuzzArtifactSelector[] memory values) {}
    function targetArtifacts() external pure returns (string[] memory values) {}
    function excludeArtifacts() external pure returns (string[] memory values) {}
    function targetSenders() external pure returns (address[] memory values) {}
    function excludeSenders() external pure returns (address[] memory values) {}
    function excludeContracts() external pure returns (address[] memory values) {}
    function targetInterfaces() external pure returns (FuzzInterface[] memory values) {}

    function invariantConservationOfFundingAsset() public view {
        assertEq(
            token.balanceOf(address(escrow)) + escrow.totalCreatorWithdrawn() + escrow.totalRefunded(),
            escrow.totalContributed()
        );
    }

    function invariantReleaseRightsAreFullyBacked() public view {
        assertEq(escrow.creatorWithdrawable() + escrow.totalCreatorWithdrawn(), escrow.totalReleaseCredited());
        assertTrue(escrow.totalCreatorWithdrawn() <= escrow.totalReleaseCredited());
    }

    function invariantRefundRightsAreFullyBacked() public view {
        assertEq(escrow.remainingRefundPool() + escrow.totalRefunded(), escrow.refundPool());
        assertTrue(escrow.creatorWithdrawable() + escrow.remainingRefundPool() <= token.balanceOf(address(escrow)));
    }

    function invariantReleasedAndRefundableNeverExceedContributions() public view {
        assertTrue(escrow.totalReleaseCredited() + escrow.refundPool() <= escrow.totalContributed());
    }
}
