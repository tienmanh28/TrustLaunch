// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @notice Section 5.3: settle by situation, closeBudget, the two entry points of the Court, and the 2.6 limits.
contract CoordinatorSettleTest is ReviewBase {
    IMilestoneEscrow.Result private constant UNDECIDED = IMilestoneEscrow.Result.Undecided;

    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    function _settle(bytes4 error) private {
        if (error != bytes4(0)) vm.expectRevert(error);
        coordinator.settle(id, 0, 1);
    }

    /// @dev What every settled attempt must look like, whatever the way it went.
    function _closed(uint256 seatId, uint256 balance) private view {
        IReviewerPool.Seat memory s = pool.seat(seatId);
        _yes(!s.reviewing, "seat released");
        _eq(s.freedAt, _now(), "freedAt");
        _eq(s.balance, balance, "review deposit");
        _eq(s.reserve, 40e6, "a review never touches the jury reserve");
        _yes(_attempt(id, 0, 1).settled, "settled");
        _eq(coordinator.openAttempts(id), 0, "open attempts");
        _balanced();
    }

    // ---------------------------------------------------------------- nobody was drawn

    function test_settle_neverRequested() public {
        _submitFree(id, escrow);
        uint256 submitted = _now();
        uint256 burnt = token.balanceOf(BURN);
        vm.warp(submitted + 14 days);
        _settle(IReviewCoordinator.TooEarly.selector);
        vm.warp(submitted + 14 days + 1);
        vmx.expectEmit(address(coordinator));
        emit IReviewCoordinator.Settled(id, 0, 1);
        _settle(0);
        _result(escrow, 0, 1, UNDECIDED);
        _eq(escrow.strikes(), 0, "strikes");
        _eq(coordinator.budget(id), 80e6, "budget untouched");
        _eq(token.balanceOf(BURN), burnt, "nothing burnt");
        _eq(coordinator.openAttempts(id), 0, "open attempts");
        _settle(IReviewCoordinator.WrongState.selector);
        _balanced();
    }

    function test_settle_lastDrawFailed() public {
        uint256 submitted = _now();
        _silence(_submit(id, escrow));
        _settle(IReviewCoordinator.TooEarly.selector);
        vm.warp(submitted + 14 days);
        _settle(IReviewCoordinator.TooEarly.selector);
        vm.warp(submitted + 14 days + 1);
        _settle(0);
        _result(escrow, 0, 1, UNDECIDED);
        _eq(coordinator.budget(id), 80e6, "budget untouched");
        for (uint256 i = 0; i < 12; ++i) {
            _yes(!pool.seat(i).reviewing && pool.seat(i).balance == 200e6, "nobody was touched");
        }
    }

    /// @dev A draw asked for on day 14 keeps the attempt open after day 14, until the draw has an end.
    function test_settle_waitsForAnOpenDraw() public {
        _submitFree(id, escrow);
        uint256 submitted = _now();
        vm.warp(submitted + 14 days);
        coordinator.requestReviewer{value: 0.0005 ether}(id, 0, 1);
        vm.warp(submitted + 14 days + 1);
        _settle(IReviewCoordinator.TooEarly.selector);
        vm.warp(submitted + 17 days);
        _settle(IReviewCoordinator.TooEarly.selector);
        _process();
        _settle(0);
        _result(escrow, 0, 1, UNDECIDED);
    }

    // ---------------------------------------------------------------- a silent reviewer

    function test_settle_silentReviewerLoses40() public {
        uint256 draw = _drawn(id, escrow, 6);
        uint256 found = _resolvedAt(draw);
        uint256 burnt = token.balanceOf(BURN);
        vm.warp(found + 2 days);
        _settle(IReviewCoordinator.TooEarly.selector);
        vm.warp(found + 2 days + 1);
        _settle(0);
        _closed(6, 160e6);
        _eq(token.balanceOf(BURN) - burnt, 40e6, "burnt");
        _eq(pool.seat(6).cutAt, _now(), "cutAt");
        _eq(pool.credit(reviewers[6]), 0, "no fee");
        _eq(coordinator.budget(id), 80e6, "no fee left the budget");
        _result(escrow, 0, 1, UNDECIDED);
        _eq(escrow.strikes(), 0, "strikes");
        _settle(IReviewCoordinator.WrongState.selector);
    }

    // ---------------------------------------------------------------- a decision nobody challenged

    function test_settle_approval() public {
        _held(id, escrow, 6, true);
        uint256 decided = _now();
        vm.warp(decided + 3 days);
        _settle(IMilestoneEscrow.TooEarly.selector);
        vm.warp(decided + 3 days + 1);
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _eq(coordinator.budget(id), 60e6, "budget");
        _eq(escrow.creatorCredit(), 500e6, "released");
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Released);
        _state(escrow, IMilestoneEscrow.ProjectState.Completed);
        _settle(IReviewCoordinator.WrongState.selector);
    }

    function test_settle_rejection() public {
        _held(id, escrow, 6, false);
        uint256 decided = _now();
        vm.warp(decided + 3 days);
        _settle(IMilestoneEscrow.TooEarly.selector);
        vm.warp(decided + 3 days + 1);
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _eq(escrow.creatorCredit(), 0, "nothing released");
        _eq(escrow.strikes(), 1, "strikes");
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Rejected);
        _stage(escrow, IMilestoneEscrow.Stage.Working);
    }

    /// @dev Submitting again accepts the rejection, so the first attempt can be settled inside the 3 days.
    function test_settle_rejectionAcceptedByResubmitting() public {
        _held(id, escrow, 6, false);
        _skip(1 hours);
        _submitFree(id, escrow);
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Rejected);
        _eq(escrow.attempt(), 2, "second attempt");
        _eq(coordinator.openAttempts(id), 2, "both open");
        uint256 since = escrow.stageSince();
        coordinator.settle(id, 0, 1);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _yes(!pool.seat(6).reviewing, "released");
        _eq(coordinator.openAttempts(id), 1, "one left");
        _eq(escrow.stageSince(), since, "the second attempt is untouched");
        _stage(escrow, IMilestoneEscrow.Stage.InReview);
        _yes(!_attempt(id, 0, 2).settled, "second still open");
    }

    function test_settle_afterSomebodyFinalized() public {
        _held(id, escrow, 6, true);
        _skip(3 days + 1);
        escrow.finalize();
        _yes(pool.seat(6).reviewing, "finalize alone does not release");
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _eq(escrow.creatorCredit(), 500e6, "released once");
    }

    // ---------------------------------------------------------------- a challenged decision

    function test_settle_waitsForTheVerdict() public {
        _held(id, escrow, 6, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _settle(IReviewCoordinator.TooEarly.selector);
        _vote(caseId, [2, 2, 2]);
        _settle(IReviewCoordinator.TooEarly.selector);
        court.settle(caseId);
        _settle(0);
    }

    function test_settle_upheldApproval() public {
        _held(id, escrow, 6, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _judge(caseId, [1, 1, 2]);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        Attempt memory a = _attempt(id, 0, 1);
        _yes(a.challenged && a.verdictIn && !a.overturned && !a.settled, "flags");
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 45e6 + 20e6, "75 - 15 * 2, and the fee");
        _eq(escrow.creatorCredit(), 500e6, "released");
    }

    function test_settle_overturnedApproval() public {
        _held(id, escrow, 6, true);
        _judge(_panel(id, escrow, funder, [uint256(1), 2, 3]), [2, 2, 1]);
        Attempt memory a = _attempt(id, 0, 1);
        _yes(a.challenged && a.verdictIn && a.overturned && !a.settled, "flags");
        _result(escrow, 0, 1, IMilestoneEscrow.Result.ApprovalOverturned);
        _eq(escrow.strikes(), 1, "strikes");
        _settle(0);
        _closed(6, 0);
        _eq(pool.credit(reviewers[6]), 0, "no fee");
        _eq(coordinator.budget(id), 80e6, "the fee stays in the budget");
        _eq(escrow.creatorCredit(), 0, "nothing released");
    }

    function test_settle_upheldRejection() public {
        _held(id, escrow, 6, false);
        _judge(_panel(id, escrow, creator, [uint256(1), 2, 3]), [1, 1, 1]);
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Rejected);
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 30e6 + 20e6, "75 - 15 * 3, and the fee");
        _eq(escrow.strikes(), 1, "strikes");
    }

    /// @dev Overturning a rejection never pays the creator: the attempt is void and has to be made again.
    function test_settle_overturnedRejection() public {
        _held(id, escrow, 6, false);
        _judge(_panel(id, escrow, creator, [uint256(1), 2, 3]), [2, 2, 2]);
        _result(escrow, 0, 1, IMilestoneEscrow.Result.RejectionOverturned);
        _settle(0);
        _closed(6, 0);
        _eq(pool.credit(reviewers[6]), 0, "no fee");
        _eq(escrow.strikes(), 0, "strikes");
        _eq(escrow.creatorCredit(), 0, "nothing released");
        _stage(escrow, IMilestoneEscrow.Stage.Working);
    }

    function test_settle_undecidedCaseStillPaysTheFee() public {
        _held(id, escrow, 6, true);
        _judge(_panel(id, escrow, funder, [uint256(1), 2, 3]), [1, 2, 0]);
        _result(escrow, 0, 1, UNDECIDED);
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _eq(escrow.strikes(), 0, "strikes");
    }

    function test_settle_noPanelStillPaysTheFee() public {
        _held(id, escrow, 6, true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        _skip(3 days + 1);
        court.settle(caseId);
        _settle(0);
        _closed(6, 200e6);
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _result(escrow, 0, 1, UNDECIDED);
    }

    function test_settle_unknownAttempt() public {
        _settle(IReviewCoordinator.WrongState.selector);
        _drawn(id, escrow, 6);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 0, 0);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 0, 2);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 1, 1);
        _skip(2 days + 1);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 0, 257);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 256, 1);
    }

    // ---------------------------------------------------------------- settle and expire, in both orders

    /// @dev The parts of the end state that money and later steps depend on.
    function _end() private view returns (bytes32) {
        IReviewerPool.Seat memory s = pool.seat(6);
        bytes32 seats = keccak256(abi.encode(s.balance, s.reserve, s.duties, s.reviewing, s.freedAt, s.cutAt));
        bytes32 project = keccak256(
            abi.encode(
                escrow.state(),
                escrow.stage(),
                escrow.result(0, 1),
                escrow.attempt(),
                escrow.strikes(),
                escrow.workDeadline(),
                escrow.creatorCredit(),
                escrow.refundPool()
            )
        );
        return keccak256(
            abi.encode(
                seats,
                project,
                pool.credit(reviewers[6]),
                pool.credit(funder),
                pool.credit(reviewers[1]),
                token.balanceOf(BURN),
                coordinator.budget(id),
                coordinator.openAttempts(id),
                keccak256(abi.encode(_attempt(id, 0, 1)))
            )
        );
    }

    /// @dev Runs settle alone, then expire and settle, from the same moment, and compares.
    function _bothOrders(uint256 caseId, bool hasCase) private returns (bytes32 end) {
        uint256 start = vmx.snapshotState();
        if (hasCase) court.settle(caseId);
        coordinator.settle(id, 0, 1);
        end = _end();
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.expire();
        vmx.revertToState(start);

        escrow.expire();
        _result(escrow, 0, 1, UNDECIDED);
        if (hasCase) {
            _settle(IReviewCoordinator.TooEarly.selector);
            court.settle(caseId);
        }
        coordinator.settle(id, 0, 1);
        assertEq(_end(), end);
        _yes(!pool.seat(6).reviewing, "seat 6 is free");
        _eq(coordinator.openAttempts(id), 0, "open attempts");
        _balanced();
    }

    function test_expireAndSettle_neverDrawn() public {
        _submitFree(id, escrow);
        uint256 submitted = _now();
        vm.warp(submitted + 20 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.expire();
        vm.warp(submitted + 20 days + 1);
        _bothOrders(0, false);
    }

    function test_expireAndSettle_silentReviewer() public {
        _drawn(id, escrow, 6);
        _skip(20 days + 1);
        _bothOrders(0, false);
        _eq(pool.seat(6).balance, 160e6, "still pays for the silence");
    }

    function test_expireAndSettle_noPanel() public {
        _held(id, escrow, 6, true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        _skip(10 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.expire();
        _skip(1);
        _bothOrders(caseId, true);
        _eq(pool.credit(funder), 55e6, "bond less the fee");
    }

    /// @dev After 10 days the money still follows the votes, but the milestone is Undecided in either order.
    function test_expireAndSettle_overturnedTooLate() public {
        _held(id, escrow, 6, true);
        uint256 challenged = _now();
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _vote(caseId, [2, 2, 2]);
        vm.warp(challenged + 10 days + 1);
        _bothOrders(caseId, true);
        _eq(pool.seat(6).balance, 0, "money follows the votes");
        _eq(pool.credit(funder), 115e6, "bond and bounty");
        _eq(pool.credit(reviewers[6]), 0, "no fee");
        _eq(escrow.strikes(), 0, "no strike");
    }

    function test_expireAndSettle_upheldTooLate() public {
        _held(id, escrow, 6, true);
        uint256 challenged = _now();
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _vote(caseId, [1, 1, 1]);
        vm.warp(challenged + 10 days + 1);
        _bothOrders(caseId, true);
        _eq(escrow.creatorCredit(), 0, "an approval that took too long releases nothing");
        _eq(pool.credit(reviewers[6]), 30e6 + 20e6, "reviewer still paid");
    }

    /// @dev At exactly 10 days the verdict still counts.
    function test_verdictAtTenDaysCounts() public {
        _held(id, escrow, 6, true);
        uint256 challenged = _now();
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _vote(caseId, [1, 1, 1]);
        vm.warp(challenged + 10 days);
        court.settle(caseId);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        _settle(0);
        _eq(escrow.creatorCredit(), 500e6, "released");
    }

    // ---------------------------------------------------------------- two milestones

    /// @dev finalize moves the escrow on without the Coordinator, so the first attempt is settled late.
    function test_twoMilestones_settleAfterTheNextSubmission() public {
        (id, escrow) = _funded(_amounts(200 * UNIT, 300 * UNIT));
        _held(id, escrow, 6, true);
        _skip(3 days + 1);
        escrow.finalize();
        _eq(escrow.current(), 1, "second milestone");
        _eq(escrow.workDeadline(), _now() + 30 days, "its clock starts at the release");
        _submitFree(id, escrow);
        uint256 since = escrow.stageSince();
        _eq(coordinator.openAttempts(id), 2, "open attempts");
        _yes(pool.seat(6).reviewing, "first reviewer still held");
        _skip(1 hours);
        coordinator.settle(id, 0, 1);
        _closedFirst();
        _eq(escrow.current(), 1, "current");
        _eq(escrow.attempt(), 1, "attempt");
        _eq(escrow.strikes(), 0, "strikes");
        _eq(escrow.stageSince(), since, "stageSince");
        _stage(escrow, IMilestoneEscrow.Stage.InReview);
        _result(escrow, 1, 1, IMilestoneEscrow.Result.None);
        _yes(!_attempt(id, 1, 1).settled, "second milestone still open");
        _eq(escrow.creatorCredit(), 200e6, "only the first amount");
    }

    function _closedFirst() private view {
        _eq(pool.credit(reviewers[6]), 20e6, "fee");
        _yes(!pool.seat(6).reviewing, "released");
        _eq(coordinator.budget(id), 140e6, "budget");
        _eq(coordinator.openAttempts(id), 1, "open attempts");
        _balanced();
    }

    function test_twoMilestones_closeBudgetGivesTheExactRest() public {
        (id, escrow) = _funded(_amounts(200 * UNIT, 300 * UNIT));
        _held(id, escrow, 6, true);
        _skip(3 days + 1);
        coordinator.settle(id, 0, 1);
        _held(id, escrow, 7, true);
        _skip(3 days + 1);
        escrow.finalize();
        _state(escrow, IMilestoneEscrow.ProjectState.Completed);
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.closeBudget(id);
        coordinator.settle(id, 1, 1);
        uint256 before = token.balanceOf(creator);
        vmx.expectEmit(address(coordinator));
        emit IReviewCoordinator.BudgetClosed(id, 120e6);
        vm.prank(stranger);
        coordinator.closeBudget(id);
        _eq(pool.credit(creator), 120e6, "160 - 2 * 20");
        _eq(coordinator.budget(id), 0, "budget");
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.closeBudget(id);
        vm.prank(creator);
        pool.claim();
        _eq(token.balanceOf(creator) - before, 120e6, "claimed");
        _balanced();
    }

    // ---------------------------------------------------------------- closeBudget

    function test_closeBudget_notWhileTheProjectRuns() public {
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.closeBudget(id);
        (bytes32 unfunded,) = _project(_amounts(100 * UNIT));
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.closeBudget(unfunded);
        _drawn(id, escrow, 6);
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.closeBudget(id);
    }

    function test_closeBudget_fundingFailed() public {
        (bytes32 other, MilestoneEscrow dead) = _project(_amounts(100 * UNIT, 100 * UNIT));
        _skip(30 days + 1);
        dead.expire();
        coordinator.closeBudget(other);
        _eq(pool.credit(creator), 160e6, "nothing was used");
        _balanced();
    }

    /// @dev Four attempts of 20 use the budget up, so there is nothing to close.
    function test_closeBudget_usedUpExactly() public {
        for (uint256 i = 0; i < 4; ++i) {
            _drawn(id, escrow, i);
            _decide(id, escrow, UNAVAILABLE);
        }
        _state(escrow, IMilestoneEscrow.ProjectState.Refundable);
        _eq(coordinator.budget(id), 0, "budget");
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.closeBudget(id);
        _eq(escrow.refundPool(), 500e6, "refundPool");
    }

    /// @dev The project is over at the third strike, but the last reviewer is still unpaid.
    function test_closeBudget_waitsForTheLastAttempt() public {
        for (uint256 i = 0; i < 3; ++i) {
            _held(id, escrow, i, false);
            _skip(3 days + 1);
            escrow.finalize();
            if (i < 2) coordinator.settle(id, 0, i + 1);
        }
        _state(escrow, IMilestoneEscrow.ProjectState.Refundable);
        _eq(coordinator.openAttempts(id), 1, "open attempts");
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.closeBudget(id);
        coordinator.settle(id, 0, 3);
        coordinator.closeBudget(id);
        _eq(pool.credit(creator), 20e6, "80 - 3 * 20");
        _eq(pool.credit(reviewers[2]), 20e6, "last fee");
    }

    // ---------------------------------------------------------------- Unavailable

    function test_unavailable_cannotBeChallengedAndNeedsANewAttempt() public {
        _drawn(id, escrow, 6);
        _decide(id, escrow, UNAVAILABLE);
        _give(funder, 75 * UNIT);
        vm.prank(funder);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        court.challenge(id, 0, keccak256("claim"), "ipfs://claim");
        _give(creator, 75 * UNIT);
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        court.challenge(id, 0, keccak256("claim"), "ipfs://claim");
        _submitFree(id, escrow);
        _eq(escrow.attempt(), 2, "attempt");
        _yes(coordinator.isParty(id, 0, 2, reviewers[6]), "not drawn again for this milestone");
    }

    // ---------------------------------------------------------------- functions of the Court

    function test_onlyTheCourt() public {
        _held(id, escrow, 6, true);
        address[4] memory callers = [creator, funder, address(pool), address(registry)];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(IReviewCoordinator.Unauthorized.selector);
            coordinator.onChallenge(id, 0, funder);
            for (uint256 v = 0; v < 3; ++v) {
                vm.prank(callers[i]);
                vm.expectRevert(IReviewCoordinator.Unauthorized.selector);
                coordinator.onVerdict(id, 0, 1, IReviewCoordinator.Verdict(v));
            }
        }
    }

    /// @dev The overturned reviewer's 200 lands in the Court's funds in the same transaction.
    function test_onVerdict_movesThe200ToTheCourt() public {
        _held(id, escrow, 6, true);
        _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _eq(pool.funds(address(court)), 75e6, "bond");
        vm.prank(address(court));
        coordinator.onVerdict(id, 0, 1, IReviewCoordinator.Verdict.Overturned);
        _eq(pool.funds(address(court)), 275e6, "bond and seat");
        _eq(pool.seat(6).balance, 0, "seat");
        _yes(pool.seat(6).reviewing, "released only by settle");
        _balanced();
    }
}
