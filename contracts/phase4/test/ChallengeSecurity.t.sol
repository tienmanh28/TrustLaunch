// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ChallengeCoordinatorTest, EvidenceVm} from "./ChallengeCoordinator.t.sol";
import {ChallengeCoordinator as C} from "../src/ChallengeCoordinator.sol";
import {ChallengeEscrow as E} from "../src/ChallengeEscrow.sol";
import {StakingFaultToken} from "base-test/mocks/StakingFaultToken.sol";
import {ReentrancyGuard} from "base/libraries/ReentrancyGuard.sol";
import {SafeTransferLib} from "base/libraries/SafeTransferLib.sol";

contract ChallengeSecurityTest is ChallengeCoordinatorTest {
    function _faultSetup() private returns (StakingFaultToken f, C fc, bytes32 pid, E escrow) {
        f = new StakingFaultToken();
        fc = new C(f,10e6,2 days,2 days,2 days,C.FallbackRule.Uphold,primary,backup);
        f.mint(creator,1000e6); f.mint(address(this),1000e6); f.mint(reviewer,1000e6); f.mint(challenger,1000e6);
        E.Input[] memory inputs = new E.Input[](1);
        inputs[0] = E.Input(100e6,uint64(block.timestamp+30 days),keccak256("criteria"));
        vm.startPrank(creator);
        (pid,escrow) = fc.factory().create(keccak256("meta"),"ipfs://meta",uint64(block.timestamp+1 days),2 days,2 days,inputs);
        f.approve(address(fc),type(uint256).max); vm.stopPrank();
    }
    function testSecurityFuzzRejectsUnsupportedBudgetTokenDeltas(uint8 mode) public {
        uint8[5] memory modes = [uint8(4),5,8,9,10];
        mode = modes[mode % 5];
        (StakingFaultToken f,C fc,bytes32 pid,) = _faultSetup();
        f.configure(mode,address(0),"");
        vm.prank(creator); vm.expectRevert(C.TokenBehavior.selector); fc.fundBudget(pid);
        f.configure(0,address(0),"");
        assertEq(f.balanceOf(address(fc)),0); assertEq(f.balanceOf(creator),1000e6);
        assertEq(fc.totalBudget(),0); assertTrue(!fc.project(pid).funded);
    }
    function testSecurityChallengeTransferAndCreditPayoutRollback() public {
        (StakingFaultToken f,C fc,bytes32 pid,E escrow) = _faultSetup();
        vm.prank(creator); fc.fundBudget(pid);
        f.approve(address(escrow),100e6); escrow.contribute(100e6); escrow.activate();
        vm.prank(creator); escrow.submitEvidence(0,keccak256("e"),"ipfs://e");
        vm.startPrank(reviewer); f.approve(address(fc.staking()),100e6); fc.staking().stake(100e6); vm.stopPrank();
        vm.prank(creator); bytes32 rid = fc.propose(pid,reviewer);
        vm.prank(reviewer); fc.accept(rid); vm.prank(reviewer); fc.decide(rid,true,keccak256("r"));
        vm.prank(challenger); f.approve(address(fc),type(uint256).max);
        f.configure(4,address(0),"");
        vm.prank(challenger); vm.expectRevert(C.TokenBehavior.selector); fc.challenge(rid,keccak256("x"),"ipfs://x");
        assertEq(fc.totalBonds(),0); assertEq(uint256(fc.review(rid).status),uint256(C.Status.Provisional));
        f.configure(0,address(0),"");
        vm.prank(challenger); fc.challenge(rid,keccak256("x"),"ipfs://x");
        vm.prank(primary[0]); fc.vote(rid,false); vm.prank(primary[1]); fc.vote(rid,false);
        vm.warp(fc.review(rid).challengeDeadline+1); fc.finalize(rid);
        f.configure(11,address(0),"");
        vm.prank(challenger); vm.expectRevert(SafeTransferLib.TokenCallFailed.selector); fc.claimCredit();
        assertEq(fc.credits(challenger),10e6); assertEq(fc.totalCredits(),20e6);
        f.configure(0,address(0),""); vm.prank(challenger); fc.claimCredit();
        assertEq(fc.credits(challenger),0);
    }
    function testSecurityTokenCallbackCannotReenterBudgetFunding() public {
        (StakingFaultToken f,C fc,bytes32 pid,) = _faultSetup();
        f.configure(7,address(fc),abi.encodeCall(C.fundBudget,(pid)));
        vm.prank(creator); fc.fundBudget(pid);
        assertEq(bytes32(f.callbackError()),bytes32(ReentrancyGuard.ReentrantCall.selector));
        assertEq(fc.totalBudget(),20e6);
    }
    function testSecurityLateAcceptanceCannotLockOrConsumeBudget() public {
        vm.prank(creator); bytes32 id = c.propose(projectId,reviewer);
        vm.warp(c.review(id).acceptBy+1);
        vm.prank(reviewer); vm.expectRevert(C.Deadline.selector); c.accept(id);
        assertEq(staking.lockedStake(reviewer),0); assertEq(c.project(projectId).budget,40e6); _solvent();
    }
    function testSecurityAcceptedReviewCannotBeTimedOutAsUnassigned() public {
        bytes32 id = _accepted(); vm.warp(c.review(id).reviewDeadline+1);
        vm.expectRevert(C.WrongState.selector); c.timeoutUnassigned(projectId);
        assertEq(staking.lockedStake(reviewer),100e6);
        c.timeoutReview(id); _solvent();
    }
    function testSecurityNoConsentTimeoutWorksWithoutAProposal() public {
        vm.warp(e.milestone(0).reviewDeadline+1); c.timeoutUnassigned(projectId);
        assertEq(e.milestone(0).rejections,1); assertEq(staking.totalSlashCredit(),0);
        assertEq(c.project(projectId).budget,40e6);
        vm.warp(e.milestone(0).retryDeadline+1); e.timeoutUnsubmitted(); c.closeBudget(projectId);
        assertEq(c.credits(creator),40e6); _solvent();
    }
    function testSecurityFuzzResolverParticipationAndCustody(uint8 participants,uint8 choices,bool approval) public {
        bytes32 id = _challenged(approval);
        for (uint8 i; i < 3; ++i) if (participants & (uint8(1)<<i) != 0 && c.review(id).status == C.Status.Challenged)
            _vote(id,primary[i],choices & (uint8(1)<<i) != 0);
        if (c.review(id).status == C.Status.Challenged) {
            vm.warp(c.review(id).primaryDeadline+1);
            for (uint8 i; i < 3; ++i) if (participants & (uint8(1)<<(i+3)) != 0 && c.review(id).status == C.Status.Challenged)
                _vote(id,backup[i],choices & (uint8(1)<<(i+3)) != 0);
        }
        if (c.review(id).status == C.Status.Challenged) { vm.warp(c.review(id).backupDeadline+1); c.finalize(id); }
        assertEq(staking.principal(reviewer),400e6); assertEq(staking.totalSlashCredit(),0);
        assertEq(staking.lockedStake(reviewer),0); assertEq(c.totalBonds(),0);
        assertEq(c.totalCredits(),20e6); _solvent();
    }
    function testSecurityFuzzRefundRoundingAllPrincipalAndEarnedFunds(uint128 a,uint128 b) public {
        uint256 first = bound(uint256(a),1,1e30);
        uint256 second = bound(uint256(b),1,1e30);
        E.Input[] memory inputs = new E.Input[](2);
        uint256 earned = (first+second)/3;
        if (earned == 0) earned = 1;
        inputs[0] = E.Input(earned,uint64(block.timestamp+10 days),keccak256("c0"));
        inputs[1] = E.Input(first+second-earned,uint64(block.timestamp+20 days),keccak256("c1"));
        // This contract provides projectReady for this isolated conservation property.
        // Mint-free supply is bounded independently of the fuzzed product scale.
        // Use a fault fixture with unbounded local mint, exact transfers enabled.
        StakingFaultToken f = new StakingFaultToken();
        E escrow = new E(f,address(this),creator,keccak256("round"),uint64(block.timestamp+1 days),2 days,2 days,inputs);
        f.mint(challenger,first); f.mint(reviewer,second);
        vm.startPrank(challenger); f.approve(address(escrow),first); escrow.contribute(first); vm.stopPrank();
        vm.startPrank(reviewer); f.approve(address(escrow),second); escrow.contribute(second); vm.stopPrank();
        escrow.activate(); vm.prank(creator); escrow.submitEvidence(0,keccak256("e"),"ipfs://e");
        escrow.hold(0); escrow.settle(0,true);
        vm.warp(escrow.milestone(1).submissionDeadline+1); escrow.timeoutUnsubmitted();
        vm.prank(challenger); escrow.claimRefund(); vm.prank(reviewer); escrow.claimRefund();
        assertEq(escrow.totalRefunded()+escrow.totalEarned(),first+second);
        assertEq(escrow.remainingRefundPool(),0); assertEq(escrow.remainingRefundPrincipal(),0);
        vm.prank(creator); escrow.withdrawCreator(); assertEq(f.balanceOf(address(escrow)),0);
    }
    function projectReady(bytes32) external pure returns (bool) { return true; }
    function testEvidenceExportActualFoundryEvents() public {
        evm.recordLogs();
        (projectId,e) = _create("recorded-integration"); _activate(e);
        bytes32 first = _challenged(true); _vote(first,primary[0],false); _vote(first,primary[1],false);
        vm.prank(creator); e.submitEvidence(0,keccak256("retry"),"ipfs://retry");
        bytes32 second = _provisional(true); _finish(second);
        vm.prank(creator); e.submitEvidence(1,keccak256("m1"),"ipfs://m1");
        bytes32 third = _accepted(); vm.warp(c.review(third).reviewDeadline+1); c.timeoutReview(third);
        vm.warp(e.milestone(1).retryDeadline+1); e.timeoutUnsubmitted(); c.closeBudget(projectId);
        EvidenceVm.Log[] memory logs = evm.getRecordedLogs();
        string memory raw = string.concat('{"sourceKind":"foundry-recorded-logs","networkClaim":"none-local-EVM-only","chainId":',evm.toString(block.chainid),
            ',"coordinator":"',evm.toString(address(c)),'","policyHash":"',evm.toString(abi.encodePacked(c.policyHash())),'","logs":[');
        uint256 count;
        for (uint256 i; i < logs.length; ++i) if (logs[i].emitter == address(c)) {
            if (count != 0) raw = string.concat(raw,",");
            raw = string.concat(raw,'{"sequence":',evm.toString(count++),',"emitter":"',evm.toString(logs[i].emitter),'","data":"',evm.toString(logs[i].data),'","topics":[');
            for (uint256 j; j < logs[i].topics.length; ++j) {
                if (j != 0) raw = string.concat(raw,",");
                raw = string.concat(raw,'"',evm.toString(abi.encodePacked(logs[i].topics[j])),'"');
            }
            raw = string.concat(raw,"]}");
        }
        raw = string.concat(raw,"]}");
        evm.writeFile("evidence/foundry-events-current.json",raw);
        assertEq(e.totalEarned(),40e6); assertEq(e.refundPool(),60e6);
        assertEq(c.credits(reviewer),20e6); assertEq(staking.slashCredit(creator),10e6); _solvent();
    }
}
