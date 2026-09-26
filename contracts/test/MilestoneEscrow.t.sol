// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {ReentrancyGuard} from "../src/libraries/ReentrancyGuard.sol";
import {ReentrantFundingToken} from "./mocks/ReentrantFundingToken.sol";

contract FeeOnTransferToken is IERC20 {
    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public override allowance;

    constructor(uint256 supply) {
        balanceOf[msg.sender] = supply;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return _transfer(msg.sender, to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        return _transfer(from, to, amount);
    }

    function _transfer(address from, address to, uint256 amount) internal returns (bool) {
        balanceOf[from] -= amount;
        uint256 received = amount - (amount / 10);
        balanceOf[to] += received;
        return true;
    }
}

    contract MilestoneEscrowTest is TestBase {
        uint256 internal constant UNIT = 1e6;
        uint256 internal constant GOAL = 1_000 * UNIT;
        uint64 internal constant REVIEW_PERIOD = 3 days;
        uint64 internal constant RETRY_PERIOD = 5 days;

        address internal constant CREATOR = address(0xC0FFEE);
        address internal constant REVIEWER = address(0xBEEF);
        address internal constant ALICE = address(0xA11CE);
        address internal constant BOB = address(0xB0B);
        address internal constant STRANGER = address(0xBAD);

        MockUSDC internal token;
        MilestoneEscrow internal escrow;
        uint64 internal fundingDeadline;
        uint64 internal firstDeadline;
        uint64 internal secondDeadline;

        function setUp() public {
            token = new MockUSDC(10_000 * UNIT);
            fundingDeadline = uint64(block.timestamp + 7 days);
            firstDeadline = uint64(block.timestamp + 30 days);
            secondDeadline = uint64(block.timestamp + 60 days);
            escrow = _deploy(GOAL, 400 * UNIT, 600 * UNIT);

            token.transfer(ALICE, 2_000 * UNIT);
            token.transfer(BOB, 2_000 * UNIT);
            vm.prank(ALICE);
            token.approve(address(escrow), type(uint256).max);
            vm.prank(BOB);
            token.approve(address(escrow), type(uint256).max);
        }

        function testContributeActivateAndReadMilestones() public {
            _fundAndActivate();

            assertEq(escrow.totalContributed(), GOAL);
            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Active));
            assertEq(escrow.currentMilestoneId(), 0);
            MilestoneEscrow.Milestone memory first = escrow.getMilestone(0);
            assertEq(uint256(first.state), uint256(MilestoneEscrow.MilestoneState.InProgress));
            assertEq(first.allocation, 400 * UNIT);
        }

        function testContributionCannotExceedGoal() public {
            vm.prank(ALICE);
            escrow.contribute(900 * UNIT);

            vm.expectRevert(MilestoneEscrow.FundingGoalExceeded.selector);
            vm.prank(BOB);
            escrow.contribute(101 * UNIT);
        }

        function testZeroContributionRevertsWithoutMovingTokens() public {
            uint256 before = token.balanceOf(ALICE);
            vm.expectRevert(MilestoneEscrow.ZeroAmountReceived.selector);
            vm.prank(ALICE);
            escrow.contribute(0);

            assertEq(escrow.totalContributed(), 0);
            assertEq(token.balanceOf(ALICE), before);
            assertEq(token.balanceOf(address(escrow)), 0);
        }

        function testContributionAccountsForActualTokensReceived() public {
            FeeOnTransferToken feeToken = new FeeOnTransferToken(100 * UNIT);
            MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
            inputs[0] =
                MilestoneEscrow.MilestoneInput(
                90 * UNIT, uint64(block.timestamp + 20 days), keccak256("fee-token-test")
            );
            MilestoneEscrow feeEscrow = new MilestoneEscrow(
                IERC20(address(feeToken)),
                CREATOR,
                REVIEWER,
                90 * UNIT,
                uint64(block.timestamp + 2 days),
                REVIEW_PERIOD,
                RETRY_PERIOD,
                inputs
            );
            feeToken.approve(address(feeEscrow), 100 * UNIT);
            feeEscrow.contribute(100 * UNIT);

            assertEq(feeEscrow.totalContributed(), 90 * UNIT);
            assertEq(feeEscrow.contributions(address(this)), 90 * UNIT);
            assertEq(feeToken.balanceOf(address(feeEscrow)), 90 * UNIT);
        }

        function testTokenCallbackCannotReenterContribution() public {
            ReentrantFundingToken hostileToken = new ReentrantFundingToken(100 * UNIT);
            MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
            inputs[0] =
                MilestoneEscrow.MilestoneInput(
                100 * UNIT, uint64(block.timestamp + 20 days), keccak256("callback-test")
            );
            MilestoneEscrow target = new MilestoneEscrow(
                IERC20(address(hostileToken)),
                CREATOR,
                REVIEWER,
                100 * UNIT,
                uint64(block.timestamp + 2 days),
                REVIEW_PERIOD,
                RETRY_PERIOD,
                inputs
            );
            hostileToken.setEscrow(target);
            hostileToken.approve(address(target), 100 * UNIT);

            target.contribute(100 * UNIT);

            assertTrue(hostileToken.callbackAttempted());
            assertTrue(hostileToken.callbackError() == ReentrancyGuard.ReentrantCall.selector);
            assertEq(target.totalContributed(), 100 * UNIT);
            assertEq(hostileToken.balanceOf(address(target)), 100 * UNIT);
        }

        function testOnlyCreatorCanSubmitEvidence() public {
            _fundAndActivate();
            vm.expectRevert(MilestoneEscrow.Unauthorized.selector);
            vm.prank(STRANGER);
            escrow.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        }

        function testEvidenceRequiresNonzeroCommitmentAndUri() public {
            _fundAndActivate();
            vm.expectRevert(MilestoneEscrow.InvalidEvidence.selector);
            vm.prank(CREATOR);
            escrow.submitEvidence(0, bytes32(0), "ipfs://evidence");

            vm.expectRevert(MilestoneEscrow.InvalidEvidence.selector);
            vm.prank(CREATOR);
            escrow.submitEvidence(0, keccak256("evidence"), "");
        }

        function testEvidenceCannotTargetPendingOrAlreadySubmittedMilestone() public {
            _fundAndActivate();

            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 1, MilestoneEscrow.MilestoneState.Pending
                )
            );
            vm.prank(CREATOR);
            escrow.submitEvidence(1, keccak256("future"), "ipfs://future");

            _submit(0, "first");
            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 0, MilestoneEscrow.MilestoneState.Submitted
                )
            );
            vm.prank(CREATOR);
            escrow.submitEvidence(0, keccak256("duplicate"), "ipfs://duplicate");
        }

        function testDecisionAndFinalizationRequireSubmittedAndApprovedStates() public {
            _fundAndActivate();

            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 0, MilestoneEscrow.MilestoneState.InProgress
                )
            );
            vm.prank(REVIEWER);
            escrow.approveMilestone(0);

            _submit(0, "first");
            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 0, MilestoneEscrow.MilestoneState.Submitted
                )
            );
            escrow.finalizeMilestone(0);

            vm.prank(REVIEWER);
            escrow.approveMilestone(0);
            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 0, MilestoneEscrow.MilestoneState.Approved
                )
            );
            vm.prank(REVIEWER);
            escrow.approveMilestone(0);
        }

        function testOnlyReviewerCanDecide() public {
            _fundAndActivate();
            _submit(0, "first");

            vm.expectRevert(MilestoneEscrow.Unauthorized.selector);
            vm.prank(STRANGER);
            escrow.approveMilestone(0);
        }

        function testApproveFinalizeWithdrawAndRejectDoubleFinalize() public {
            _fundAndActivate();
            _submit(0, "first");
            vm.prank(REVIEWER);
            escrow.approveMilestone(0);
            escrow.finalizeMilestone(0);

            assertEq(escrow.creatorWithdrawable(), 400 * UNIT);
            assertEq(escrow.totalReleaseCredited(), 400 * UNIT);

            vm.expectRevert(
                abi.encodeWithSelector(
                    MilestoneEscrow.InvalidMilestoneState.selector, 0, MilestoneEscrow.MilestoneState.Released
                )
            );
            escrow.finalizeMilestone(0);

            uint256 creatorBefore = token.balanceOf(CREATOR);
            vm.prank(CREATOR);
            escrow.withdrawReleasedFunds();
            assertEq(token.balanceOf(CREATOR) - creatorBefore, 400 * UNIT);

            vm.expectRevert(MilestoneEscrow.NothingToWithdraw.selector);
            vm.prank(CREATOR);
            escrow.withdrawReleasedFunds();
        }

        function testOnlyCreatorCanWithdrawReleasedFunds() public {
            _fundAndActivate();
            _submitApproveFinalize(0, "first");

            vm.expectRevert(MilestoneEscrow.Unauthorized.selector);
            vm.prank(STRANGER);
            escrow.withdrawReleasedFunds();

            assertEq(escrow.creatorWithdrawable(), 400 * UNIT);
            assertEq(escrow.totalCreatorWithdrawn(), 0);
        }

        function testFundingFailureCreatesFullRefundExit() public {
            vm.prank(ALICE);
            escrow.contribute(250 * UNIT);
            vm.warp(uint256(fundingDeadline) + 1);
            escrow.triggerFundingRefund();

            assertEq(escrow.refundPool(), 250 * UNIT);
            uint256 before = token.balanceOf(ALICE);
            vm.prank(ALICE);
            escrow.claimRefund();
            assertEq(token.balanceOf(ALICE) - before, 250 * UNIT);
        }

        function testNonContributorCannotClaimRefund() public {
            vm.prank(ALICE);
            escrow.contribute(250 * UNIT);
            vm.warp(uint256(fundingDeadline) + 1);
            escrow.triggerFundingRefund();

            vm.expectRevert(MilestoneEscrow.NothingToRefund.selector);
            vm.prank(STRANGER);
            escrow.claimRefund();

            assertEq(escrow.remainingRefundPool(), 250 * UNIT);
        }

        function testFundingDeadlineBoundary() public {
            vm.warp(fundingDeadline);
            vm.prank(ALICE);
            escrow.contribute(100 * UNIT);

            vm.expectRevert(MilestoneEscrow.DeadlineNotReached.selector);
            escrow.triggerFundingRefund();

            vm.warp(uint256(fundingDeadline) + 1);
            vm.expectRevert(MilestoneEscrow.FundingClosed.selector);
            vm.prank(BOB);
            escrow.contribute(100 * UNIT);

            escrow.triggerFundingRefund();
            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
            assertEq(escrow.refundPool(), 100 * UNIT);
        }

        function testCreatorSilenceCreatesRefundExit() public {
            _fundAndActivate();
            vm.warp(uint256(firstDeadline) + 1);
            escrow.processMilestoneTimeout(0);

            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
            assertEq(escrow.refundPool(), GOAL);
        }

        function testReviewerSilenceAllowsOneRetryThenRefunds() public {
            _fundAndActivate();
            _submit(0, "attempt-one");
            MilestoneEscrow.Milestone memory first = escrow.getMilestone(0);
            vm.warp(uint256(first.reviewDeadline) + 1);
            escrow.processMilestoneTimeout(0);

            first = escrow.getMilestone(0);
            assertEq(first.rejectionCount, 1);
            assertEq(uint256(first.state), uint256(MilestoneEscrow.MilestoneState.Rejected));

            _submit(0, "attempt-two");
            first = escrow.getMilestone(0);
            vm.warp(uint256(first.reviewDeadline) + 1);
            escrow.processMilestoneTimeout(0);

            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
            assertEq(escrow.refundPool(), GOAL);
        }

        function testCreatorMissesRetryDeadlineCreatesRefundExit() public {
            _fundAndActivate();
            _submit(0, "attempt-one");
            vm.prank(REVIEWER);
            escrow.rejectMilestone(0);

            MilestoneEscrow.Milestone memory first = escrow.getMilestone(0);
            vm.warp(uint256(first.retryDeadline) + 1);
            escrow.processMilestoneTimeout(0);
            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        }

        function testReleasedAllocationCannotBeRefundedAgain() public {
            _fundAndActivate();
            _submitApproveFinalize(0, "first");

            vm.warp(uint256(secondDeadline) + 1);
            escrow.processMilestoneTimeout(1);

            assertEq(escrow.totalReleaseCredited(), 400 * UNIT);
            assertEq(escrow.refundPool(), 600 * UNIT);
            assertEq(escrow.creatorWithdrawable(), 400 * UNIT);

            uint256 aliceBefore = token.balanceOf(ALICE);
            vm.prank(ALICE);
            escrow.claimRefund();
            assertEq(token.balanceOf(ALICE) - aliceBefore, 360 * UNIT);

            uint256 bobBefore = token.balanceOf(BOB);
            vm.prank(BOB);
            escrow.claimRefund();
            assertEq(token.balanceOf(BOB) - bobBefore, 240 * UNIT);

            assertEq(escrow.totalRefunded(), 600 * UNIT);
            assertEq(escrow.remainingRefundPool(), 0);
            assertEq(token.balanceOf(address(escrow)), 400 * UNIT);
        }

        function testCannotClaimRefundTwice() public {
            vm.prank(ALICE);
            escrow.contribute(100 * UNIT);
            vm.warp(uint256(fundingDeadline) + 1);
            escrow.triggerFundingRefund();
            vm.prank(ALICE);
            escrow.claimRefund();

            vm.expectRevert(MilestoneEscrow.RefundAlreadyClaimed.selector);
            vm.prank(ALICE);
            escrow.claimRefund();
        }

        function testSecondExplicitRejectionIsTerminal() public {
            _fundAndActivate();
            _submit(0, "one");
            vm.prank(REVIEWER);
            escrow.rejectMilestone(0);
            _submit(0, "two");
            vm.prank(REVIEWER);
            escrow.rejectMilestone(0);

            assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        }

        function testFaucetHasCooldownAndLifetimeAccounting() public {
            vm.prank(STRANGER);
            token.faucet();
            assertEq(token.balanceOf(STRANGER), token.FAUCET_AMOUNT());

            vm.expectRevert(
                abi.encodeWithSelector(
                    MockUSDC.FaucetCooldownActive.selector, block.timestamp + token.FAUCET_COOLDOWN()
                )
            );
            vm.prank(STRANGER);
            token.faucet();

            vm.warp(block.timestamp + token.FAUCET_COOLDOWN());
            vm.prank(STRANGER);
            token.faucet();
            assertEq(token.faucetMinted(STRANGER), token.FAUCET_AMOUNT() * 2);
        }

        function _deploy(uint256 goal, uint256 firstAllocation, uint256 secondAllocation)
            internal
            returns (MilestoneEscrow deployed)
        {
            MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](2);
            inputs[0] = MilestoneEscrow.MilestoneInput(firstAllocation, firstDeadline, keccak256("criteria-one"));
            inputs[1] = MilestoneEscrow.MilestoneInput(secondAllocation, secondDeadline, keccak256("criteria-two"));
            deployed = new MilestoneEscrow(
                IERC20(address(token)), CREATOR, REVIEWER, goal, fundingDeadline, REVIEW_PERIOD, RETRY_PERIOD, inputs
            );
        }

        function _fundAndActivate() internal {
            vm.prank(ALICE);
            escrow.contribute(600 * UNIT);
            vm.prank(BOB);
            escrow.contribute(400 * UNIT);
            escrow.activateProject();
        }

        function _submit(uint256 milestoneId, string memory seed) internal {
            vm.prank(CREATOR);
            escrow.submitEvidence(milestoneId, keccak256(bytes(seed)), string.concat("ipfs://", seed));
        }

        function _submitApproveFinalize(uint256 milestoneId, string memory seed) internal {
            _submit(milestoneId, seed);
            vm.prank(REVIEWER);
            escrow.approveMilestone(milestoneId);
            escrow.finalizeMilestone(milestoneId);
        }
    }
