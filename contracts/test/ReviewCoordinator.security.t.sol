// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase} from "./TestBase.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {StakingFaultToken} from "./mocks/StakingFaultToken.sol";
import {SafeTransferLib} from "../src/libraries/SafeTransferLib.sol";
import {ReentrancyGuard} from "../src/libraries/ReentrancyGuard.sol";

contract ReviewCoordinatorSecurityTest is TestBase {
    StakingFaultToken internal token;
    ProjectRegistry internal registry;
    ReviewCoordinator internal coordinator;
    address internal creator = address(0xc1);
    address internal reviewer = address(0xa1);
    bytes32 internal projectId;
    MilestoneEscrow internal escrow;

    function setUp() public {
        vm.warp(1000);
        token = new StakingFaultToken();
        registry = new ProjectRegistry(token);
        coordinator = new ReviewCoordinator(registry);
        token.mint(creator, 1000e6);
        token.mint(reviewer, 1000e6);
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 10 days), keccak256("criteria"));
        ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
            "security-project",
            keccak256("meta"),
            "ipfs://meta",
            address(coordinator),
            100e6,
            uint64(block.timestamp + 1 days),
            48 hours,
            48 hours,
            inputs
        );
        vm.startPrank(creator);
        address deployed;
        (projectId, deployed) = registry.createProject(input);
        escrow = MilestoneEscrow(deployed);
        token.approve(address(coordinator), type(uint256).max);
        vm.stopPrank();
    }

    function _register() internal {
        vm.prank(creator);
        coordinator.registerProject(projectId);
    }

    function _creditReward() internal {
        _register();
        token.mint(address(this), 100e6);
        token.approve(address(escrow), 100e6);
        escrow.contribute(100e6);
        escrow.activateProject();
        vm.prank(creator);
        escrow.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        vm.startPrank(reviewer);
        token.approve(address(coordinator.staking()), 100e6);
        coordinator.staking().stake(100e6);
        vm.stopPrank();
        vm.prank(creator);
        bytes32 invitation = coordinator.proposeReview(projectId, 0, reviewer);
        vm.prank(reviewer);
        coordinator.acceptReview(invitation);
        bytes32 id = coordinator.getProject(projectId).openReview;
        vm.prank(reviewer);
        coordinator.recordDecision(id, true, keccak256("reason"));
    }

    function testFalseReturnRegistrationRollsBack() public {
        token.configure(1, address(0), "");
        vm.expectRevert(SafeTransferLib.TokenCallFailed.selector);
        _register();
        assertTrue(!coordinator.getProject(projectId).exists);
        assertEq(coordinator.totalAvailable(), 0);
    }

    function testNoReturnRegistrationSupported() public {
        token.configure(2, address(0), "");
        _register();
        assertEq(coordinator.totalAvailable(), 20e6);
    }

    function testFuzzBadInboundDelta(uint8 seed) public {
        uint256 mode = 4 + seed % 2;
        token.configure(mode, address(0), "");
        vm.expectRevert(ReviewCoordinator.UnsupportedTokenBehavior.selector);
        _register();
        assertTrue(!coordinator.getProject(projectId).exists);
        assertEq(token.balanceOf(address(coordinator)), 0);
    }

    function testMalformedReturnRegistrationRollsBack() public {
        token.configure(3, address(0), "");
        vm.expectRevert(bytes(""));
        _register();
        assertEq(coordinator.totalAvailable(), 0);
    }

    function testRevertingBalanceQueryRegistrationRollsBack() public {
        token.configure(6, address(0), "");
        vm.expectRevert(SafeTransferLib.TokenBalanceQueryFailed.selector);
        _register();
        assertTrue(!coordinator.getProject(projectId).exists);
    }

    function testRegistrationCallbackBlocked() public {
        token.configure(7, address(coordinator), abi.encodeCall(ReviewCoordinator.registerProject, (projectId)));
        _register();
        assertEq(bytes32(token.callbackError()), bytes32(ReentrancyGuard.ReentrantCall.selector));
        assertEq(coordinator.totalAvailable(), 20e6);
    }

    function testRewardPayoutFailureRestoresCredit() public {
        _creditReward();
        token.configure(1, address(0), "");
        vm.expectRevert(SafeTransferLib.TokenCallFailed.selector);
        vm.prank(reviewer);
        coordinator.claimRewards();
        assertEq(coordinator.rewardCredit(reviewer), 10e6);
        assertEq(coordinator.totalRewardCredit(), 10e6);
        token.configure(0, address(0), "");
        vm.prank(reviewer);
        coordinator.claimRewards();
        assertEq(coordinator.rewardCredit(reviewer), 0);
    }

    function testFuzzBadOutboundDelta(uint8 seed) public {
        _creditReward();
        uint256[4] memory modes = [uint256(4), 5, 8, 9];
        token.configure(modes[seed % 4], address(0), "");
        vm.expectRevert(ReviewCoordinator.UnsupportedTokenBehavior.selector);
        vm.prank(reviewer);
        coordinator.claimRewards();
        assertEq(coordinator.rewardCredit(reviewer), 10e6);
        assertEq(token.balanceOf(address(coordinator)), 20e6);
    }

    function testRewardClaimCallbackBlocked() public {
        _creditReward();
        token.configure(7, address(coordinator), abi.encodeCall(ReviewCoordinator.claimRewards, ()));
        vm.prank(reviewer);
        coordinator.claimRewards();
        assertEq(bytes32(token.callbackError()), bytes32(ReentrancyGuard.ReentrantCall.selector));
        assertEq(coordinator.totalRewardCredit(), 0);
    }

    function testRefundFailureRestoresProjectCredit() public {
        _register();
        vm.warp(escrow.fundingDeadline() + 1);
        escrow.triggerFundingRefund();
        coordinator.closeProjectBudget(projectId);
        token.configure(1, address(0), "");
        vm.expectRevert(SafeTransferLib.TokenCallFailed.selector);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
        assertEq(coordinator.getProject(projectId).refundable, 20e6);
        assertEq(coordinator.totalRefundable(), 20e6);
    }

    function testDonationDoesNotIncreaseBudget() public {
        _register();
        token.mint(address(coordinator), 100e6);
        assertEq(coordinator.getProject(projectId).available, 20e6);
        assertEq(coordinator.totalAvailable(), 20e6);
        assertEq(token.balanceOf(address(coordinator)), 120e6);
    }

    function testSuccessfulNoOpAndRevertingTransfersCannotCreateOrConsumeLiabilities() public {
        for (uint256 mode = 10; mode <= 11; mode++) {
            token.configure(mode, address(0), "");
            vm.expectRevert(
                mode == 10
                    ? ReviewCoordinator.UnsupportedTokenBehavior.selector
                    : SafeTransferLib.TokenCallFailed.selector
            );
            _register();
            assertTrue(!coordinator.getProject(projectId).exists);
            assertEq(coordinator.totalAvailable(), 0);
            assertEq(token.balanceOf(address(coordinator)), 0);
        }
        token.configure(0, address(0), "");
        _creditReward();
        for (uint256 mode = 10; mode <= 11; mode++) {
            token.configure(mode, address(0), "");
            vm.expectRevert(
                mode == 10
                    ? ReviewCoordinator.UnsupportedTokenBehavior.selector
                    : SafeTransferLib.TokenCallFailed.selector
            );
            vm.prank(reviewer);
            coordinator.claimRewards();
            assertEq(coordinator.rewardCredit(reviewer), 10e6);
            assertEq(coordinator.totalRewardCredit(), 10e6);
            assertEq(token.balanceOf(address(coordinator)), 20e6);
        }
    }

    function testRefundExactDeltaAndCrossFunctionCallbackProtection() public {
        _register();
        vm.warp(escrow.fundingDeadline() + 1);
        escrow.triggerFundingRefund();
        coordinator.closeProjectBudget(projectId);
        token.configure(10, address(0), "");
        vm.expectRevert(ReviewCoordinator.UnsupportedTokenBehavior.selector);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
        assertEq(coordinator.getProject(projectId).refundable, 20e6);
        assertEq(coordinator.totalRefundable(), 20e6);
        token.configure(7, address(coordinator), abi.encodeCall(ReviewCoordinator.closeProjectBudget, (projectId)));
        uint256 beforeBalance = token.balanceOf(creator);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
        assertEq(bytes32(token.callbackError()), bytes32(ReentrancyGuard.ReentrantCall.selector));
        assertEq(token.balanceOf(creator) - beforeBalance, 20e6);
        assertEq(coordinator.totalRefundable(), 0);
        vm.expectRevert(ReviewCoordinator.NothingToClaim.selector);
        vm.prank(creator);
        coordinator.claimProjectRefund(projectId);
    }
}
