// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ChallengeCoordinatorTest} from "./ChallengeCoordinator.t.sol";
import {ChallengeCoordinator as C} from "../src/ChallengeCoordinator.sol";

contract ChallengeWindowTest is ChallengeCoordinatorTest {
    function testWindowEarlyPrimaryQuorumCannotCreditOrUnlockUntilStrictWindowEnd() public {
        bytes32 id=_challenged(true);
        vm.prank(primary[0]);c.vote(id,true);vm.prank(primary[1]);c.vote(id,true);
        assertEq(uint256(c.review(id).status),uint256(C.Status.Resolved));
        assertEq(e.creatorCredit(),0);assertEq(staking.lockedStake(reviewer),100e6);
        assertEq(c.credits(reviewer),0);assertEq(c.totalBonds(),10e6);assertEq(c.project(projectId).budget,40e6);
        vm.prank(primary[2]);vm.expectRevert(C.WrongState.selector);c.vote(id,false);
        vm.expectRevert(C.Deadline.selector);c.finalize(id);
        vm.warp(c.review(id).challengeDeadline);
        vm.expectRevert(C.Deadline.selector);c.finalize(id);
        vm.warp(block.timestamp+1);c.finalize(id);
        assertEq(e.creatorCredit(),40e6);assertEq(staking.lockedStake(reviewer),0);assertEq(c.credits(reviewer),20e6);_solvent();
    }
    function _longWindow() private {
        c=new C(token,10e6,10 days,1 days,1 days,C.FallbackRule.Uphold,primary,backup);staking=c.staking();
        (projectId,e)=_create("long-window");_activate(e);
        vm.startPrank(reviewer);token.approve(address(staking),type(uint256).max);staking.stake(100e6);vm.stopPrank();
        vm.prank(challenger);token.approve(address(c),type(uint256).max);
    }
    function testWindowEarlyBackupQuorumAlsoDefersSettlement() public {
        _longWindow();bytes32 id=_challenged(true);
        vm.warp(c.review(id).primaryDeadline+1);
        vm.prank(backup[0]);c.vote(id,false);vm.prank(backup[1]);c.vote(id,false);
        assertEq(uint256(c.review(id).status),uint256(C.Status.Resolved));
        assertEq(e.milestone(0).rejections,0);assertEq(c.credits(challenger),0);assertEq(staking.lockedStake(reviewer),100e6);
        vm.expectRevert(C.Deadline.selector);c.finalize(id);
        vm.warp(c.review(id).challengeDeadline+1);c.finalize(id);
        assertEq(e.milestone(0).rejections,1);assertEq(c.credits(challenger),10e6);
        assertEq(staking.totalSlashCredit(),0);_solvent();
    }
    function testWindowShortResolverTimeoutsCannotBypassLongChallengeWindow() public {
        _longWindow();bytes32 id=_challenged(true);
        vm.warp(c.review(id).backupDeadline+1);
        vm.expectRevert(C.Deadline.selector);c.finalize(id);
        assertEq(e.creatorCredit(),0);assertEq(staking.lockedStake(reviewer),100e6);
        vm.warp(c.review(id).challengeDeadline+1);c.finalize(id);
        assertEq(e.creatorCredit(),40e6);assertEq(c.credits(reviewer),20e6);_solvent();
    }
}
