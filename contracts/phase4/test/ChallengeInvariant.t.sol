// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ChallengeCoordinatorTest} from "./ChallengeCoordinator.t.sol";
import {Vm} from "base-test/TestBase.sol";
import {ChallengeCoordinator as C} from "../src/ChallengeCoordinator.sol";
import {ChallengeEscrow as E} from "../src/ChallengeEscrow.sol";
import {MockUSDC} from "base/mocks/MockUSDC.sol";

contract ChallengeHandler {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    C public immutable c; E public immutable e; bytes32 public immutable pid;
    address public immutable creator; address public immutable reviewer; address public immutable challenger;
    bool public replayViolation;
    uint256 public calls;
    constructor(C c_,E e_,bytes32 pid_,address creator_,address reviewer_,address challenger_) {
        c=c_;e=e_;pid=pid_;creator=creator_;reviewer=reviewer_;challenger=challenger_;
    }
    function _past(uint256 time) private { if(block.timestamp<=time) vm.warp(time+1); }
    function step(uint256 seed) external {
        ++calls;
        C.Project memory p=c.project(pid);
        if(p.closed)return;
        if(e.state()==E.State.Completed||e.state()==E.State.Refundable){
            if(p.openReview==0)c.closeBudget(pid);return;
        }
        if(p.openReview==0){
            uint256 mid=e.currentMilestone();
            E.Milestone memory m=e.milestone(mid);
            if(m.state==E.MilestoneState.Submitted){
                if(block.timestamp+c.MIN_REVIEW_TIME()>m.reviewDeadline){_past(m.reviewDeadline);c.timeoutUnassigned(pid);}
                else {vm.prank(creator);c.propose(pid,reviewer);}
            }
            else if(m.state==E.MilestoneState.InProgress||m.state==E.MilestoneState.Rejected){
                uint256 deadline=m.state==E.MilestoneState.InProgress?m.submissionDeadline:m.retryDeadline;
                if(block.timestamp>deadline||seed%5==0){_past(deadline);e.timeoutUnsubmitted();}
                else{vm.prank(creator);e.submitEvidence(mid,keccak256(abi.encode(seed)),"ipfs://invariant");}
            }
            return;
        }
        bytes32 id=p.openReview; C.Review memory r=c.review(id);
        if(r.status==C.Status.Proposed){
            if(seed%3==0){vm.prank(creator);c.closeProposal(id);}
            else if(block.timestamp>r.acceptBy)c.closeProposal(id);
            else{vm.prank(reviewer);c.accept(id);}
        }else if(r.status==C.Status.Accepted){
            if(seed%3==0||block.timestamp>r.reviewDeadline){_past(r.reviewDeadline);c.timeoutReview(id);_replay(id);}
            else{vm.prank(reviewer);c.decide(id,seed%2==0,keccak256("invariant-rationale"));}
        }else if(r.status==C.Status.Provisional){
            if(seed%2==0&&block.timestamp<=r.challengeDeadline){vm.prank(challenger);c.challenge(id,keccak256("counter"),"ipfs://counter");}
            else{_past(r.challengeDeadline);c.finalize(id);_replay(id);}
        }else if(r.status==C.Status.Challenged){
            if(seed%4==0){_past(r.backupDeadline);_past(r.challengeDeadline);c.finalize(id);_replay(id);}
            else{
                if(seed%3==0)_past(r.primaryDeadline);
                bool backup=block.timestamp>r.primaryDeadline;
                uint8 mask=backup?r.backupFor|r.backupAgainst:r.primaryFor|r.primaryAgainst;
                for(uint8 i;i<3;++i)if(mask&(uint8(1)<<i)==0){
                    vm.prank(backup?c.backupResolvers(i):c.primaryResolvers(i));c.vote(id,seed%2==0);break;
                }
            }
        }else if(r.status==C.Status.Resolved){_past(r.challengeDeadline);c.finalize(id);_replay(id);}
    }
    function _replay(bytes32 id) private {
        (bool ok,)=address(c).call(abi.encodeCall(C.finalize,(id)));if(ok)replayViolation=true;
        (ok,)=address(c).call(abi.encodeCall(C.timeoutReview,(id)));if(ok)replayViolation=true;
    }
}
contract ChallengeInvariantTest is ChallengeCoordinatorTest {
    ChallengeHandler private handler;
    address[] private targets;
    function setUp() public override {
        super.setUp();
        handler=new ChallengeHandler(c,e,projectId,creator,reviewer,challenger);
        targets.push(address(handler));
    }
    function targetContracts() public view returns(address[] memory){return targets;}
    function invariantConservationEarnedRightsAndSingleSettlement() public view {
        _solvent();
        assertEq(e.creatorCredit()+e.totalWithdrawn(),e.totalEarned());
        assertTrue(e.totalEarned()<=e.totalContributed());
        if(e.state()==E.State.Refundable) assertEq(e.refundPool()+e.totalEarned(),e.totalContributed());
        assertTrue(!handler.replayViolation());
        C.Project memory p=c.project(projectId);
        if(p.openReview!=0){
            C.Review memory r=c.review(p.openReview);
            C.Status s=r.status;
            uint256 locked=s==C.Status.Accepted||s==C.Status.Provisional||s==C.Status.Challenged||s==C.Status.Resolved?100e6:0;
            assertEq(staking.lockedStake(reviewer),locked);
            if(s==C.Status.Provisional||s==C.Status.Challenged||s==C.Status.Resolved){
                uint256 priorEarned;
                for(uint256 i;i<r.milestone;++i)priorEarned+=e.milestone(i).allocation;
                assertEq(e.totalEarned(),priorEarned);
            }
        }else assertEq(staking.lockedStake(reviewer),0);
    }
}
