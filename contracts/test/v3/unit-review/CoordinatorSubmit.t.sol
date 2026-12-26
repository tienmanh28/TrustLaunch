// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {Log} from "../base/V3Base.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @notice Section 5.3: openBudget, submit, requestReviewer and decide.
contract CoordinatorSubmitTest is ReviewBase {
    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _funded(_amounts(200 * UNIT, 300 * UNIT));
    }

    // ---------------------------------------------------------------- openBudget

    function test_openBudget_onlyRegistry() public {
        address[4] memory callers = [creator, stranger, address(court), address(pool)];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(IReviewCoordinator.Unauthorized.selector);
            coordinator.openBudget(keccak256("new"), creator, 1);
        }
    }

    function test_openBudget_takes80PerMilestoneFromTheCreator() public {
        for (uint256 count = 1; count <= 5; ++count) {
            uint256[] memory amounts = new uint256[](count);
            for (uint256 i = 0; i < count; ++i) {
                amounts[i] = 100 * UNIT;
            }
            _give(creator, 80 * UNIT * count);
            uint256 before = token.balanceOf(creator);
            uint256 funds = pool.funds(address(coordinator));
            string memory slug = string.concat("budget-", vmx.toString(count));
            bytes32 projectId = keccak256(abi.encode(creator, keccak256(bytes(slug))));
            uint64 deadline = uint64(_now() + 30 days);
            vmx.expectEmit(address(coordinator));
            emit IReviewCoordinator.BudgetOpened(projectId, 80e6 * count);
            vm.prank(creator);
            registry.createProject(slug, "ipfs://meta", keccak256("meta"), deadline, _terms(amounts));
            _eq(coordinator.budget(projectId), 80e6 * count, "budget");
            _eq(before - token.balanceOf(creator), 80e6 * count, "paid by the creator");
            _eq(pool.funds(address(coordinator)) - funds, 80e6 * count, "funds of the Coordinator");
            _eq(coordinator.openAttempts(projectId), 0, "open attempts");
        }
        _balanced();
    }

    /// @dev Eight wallets are enough, seven are not. A wallet stops counting at requestExit, before it withdraws.
    function test_openBudget_needsEightWallets() public {
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(reviewers[i]);
            pool.requestExit(i);
        }
        _eq(pool.walletCount(), 8, "wallets");
        _project(_amounts(100 * UNIT));
        vm.prank(reviewers[4]);
        pool.requestExit(4);
        _give(creator, 80 * UNIT);
        uint64 deadline = uint64(_now() + 30 days);
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100 * UNIT));
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.PoolTooSmall.selector);
        registry.createProject("too-small", "ipfs://meta", keccak256("meta"), deadline, terms);
    }

    // ---------------------------------------------------------------- submit

    function test_submit_withoutEthLeavesTheDrawForLater() public {
        uint256 draws = pool.drawCount();
        vmx.expectEmit(address(coordinator));
        emit IReviewCoordinator.Submitted(id, 0, 1, keccak256("e1"), "ipfs://e1");
        vm.prank(creator);
        coordinator.submit(id, 0, keccak256("e1"), "ipfs://e1");
        Attempt memory a = _attempt(id, 0, 1);
        _eq(a.drawPlusOne, 0, "drawPlusOne");
        _eq(a.requestedAt, 0, "requestedAt");
        _eq(a.submittedAt, _now(), "submittedAt");
        _eq(uint256(a.decision), 0, "decision");
        _yes(!a.settled && !a.challenged && !a.verdictIn && !a.overturned, "flags");
        _eq(pool.drawCount(), draws, "no draw");
        _eq(coordinator.openAttempts(id), 1, "open attempts");
        _eq(escrow.attempt(), 1, "attempt");
        _eq(escrow.stageSince(), _now(), "stageSince");
        _stage(escrow, IMilestoneEscrow.Stage.InReview);
        assertEq(coordinator.reviewerOf(id, 0, 1), address(0));
    }

    function test_submit_withEthAsksForOneReviewerAndReturnsTheRest() public {
        vmx.deal(creator, 1 ether);
        vmx.recordLogs();
        vm.prank(creator);
        coordinator.submit{value: 0.3 ether}(id, 0, keccak256("e1"), "ipfs://e1");
        Log[] memory logs = vmx.getRecordedLogs();
        _oneLog(
            logs,
            address(coordinator),
            _topics(IReviewCoordinator.Submitted.selector, id, bytes32(0)),
            abi.encode(uint256(1), keccak256("e1"), "ipfs://e1"),
            "Submitted"
        );
        _oneLog(
            logs,
            address(pool),
            _topics(IReviewerPool.DrawRequested.selector, bytes32(0), bytes32(uint256(1))),
            abi.encode(address(coordinator), uint256(0), uint32(12)),
            "DrawRequested"
        );
        _eq(creator.balance, 1 ether - 0.0005 ether, "only the price was kept");
        _eq(address(coordinator).balance + address(pool).balance, 0, "no ETH stays");
        _eq(address(wrapper).balance, 0.0005 ether, "the wrapper was paid");
        Attempt memory a = _attempt(id, 0, 1);
        _eq(a.drawPlusOne, 1, "drawPlusOne");
        _eq(a.requestedAt, _now(), "requestedAt");
        assertEq(coordinator.reviewerOf(id, 0, 1), address(0));
    }

    function test_submit_exactPriceAndOneWeiLess() public {
        vm.prank(creator);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        coordinator.submit{value: 0.0005 ether - 1}(id, 0, keccak256("e1"), "ipfs://e1");
        _stage(escrow, IMilestoneEscrow.Stage.Working);
        vmx.deal(creator, 0.0005 ether);
        vm.prank(creator);
        coordinator.submit{value: 0.0005 ether}(id, 0, keccak256("e1"), "ipfs://e1");
        _eq(creator.balance, 0, "all spent");
        _eq(pool.drawCount(), 1, "one draw");
    }

    function test_submit_unknownProject() public {
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.UnknownProject.selector);
        coordinator.submit(keccak256("nothing"), 0, keccak256("e1"), "ipfs://e1");
    }

    function test_submit_onlyTheCreator() public {
        address[4] memory callers = [funder, stranger, reviewers[0], address(registry)];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(IReviewCoordinator.Unauthorized.selector);
            coordinator.submit(id, 0, keccak256("e1"), "ipfs://e1");
        }
    }

    function test_submit_badEvidence() public {
        _badSubmit(bytes32(0), "ipfs://e1");
        _badSubmit(keccak256("e1"), "");
        _badSubmit(keccak256("e1"), _uri(257));
    }

    function _badSubmit(bytes32 hash, string memory uri) private {
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.BadEvidence.selector);
        coordinator.submit(id, 0, hash, uri);
    }

    function test_submit_uriOf1And256Bytes() public {
        vm.prank(creator);
        coordinator.submit(id, 0, keccak256("e1"), _uri(1));
        (bytes32 other,) = _one();
        vm.prank(creator);
        coordinator.submit(other, 0, keccak256("e1"), _uri(256));
        _eq(coordinator.openAttempts(id) + coordinator.openAttempts(other), 2, "both accepted");
    }

    function test_submit_onlyTheOpenMilestone() public {
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.submit(id, 1, keccak256("e1"), "ipfs://e1");
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.submit(id, 256, keccak256("e1"), "ipfs://e1");
    }

    function test_submit_notBeforeFunding() public {
        (bytes32 other,) = _project(_amounts(100 * UNIT));
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        coordinator.submit(other, 0, keccak256("e1"), "ipfs://e1");
    }

    function test_submit_notTwiceForOneAttempt() public {
        _submitFree(id, escrow);
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        coordinator.submit(id, 0, keccak256("e2"), "ipfs://e2");
        _eq(coordinator.openAttempts(id), 1, "open attempts");
    }

    /// @dev Work is 30 days from the moment the project became active.
    function test_submit_atTheWorkDeadlineAndOneSecondLater() public {
        uint256 deadline = _now() + 30 days;
        _eq(escrow.workDeadline(), deadline, "workDeadline");
        vm.warp(deadline + 1);
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.TooLate.selector);
        coordinator.submit(id, 0, keccak256("e1"), "ipfs://e1");
        vm.warp(deadline);
        _submitFree(id, escrow);
        _eq(escrow.attempt(), 1, "accepted at the deadline");
    }

    /// @dev Accepting a rejection first moves the work deadline to now + 7 days, and only then compares.
    function test_submit_overARejectionUsesTheExtendedDeadline() public {
        vm.warp(escrow.workDeadline());
        _held(id, escrow, 0, false);
        _skip(3 days);
        _submitFree(id, escrow);
        _eq(escrow.attempt(), 2, "attempt");
        _eq(escrow.workDeadline(), _now() + 7 days, "workDeadline");
        _eq(escrow.strikes(), 1, "strikes");
    }

    /// @dev The third strike ends the project, so there is nothing to submit to; finalize is the way out.
    function test_submit_notOverTheThirdRejection() public {
        for (uint256 i = 0; i < 3; ++i) {
            _held(id, escrow, i, false);
        }
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        coordinator.submit(id, 0, keccak256("e4"), "ipfs://e4");
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        _skip(3 days + 1);
        escrow.finalize();
        _state(escrow, IMilestoneEscrow.ProjectState.Refundable);
    }

    // ---------------------------------------------------------------- requestReviewer

    /// @dev Anyone may pay, and the rest of the ETH goes to the one who paid, not to the creator.
    function test_requestReviewer_anyoneMayPay() public {
        _submitFree(id, escrow);
        _skip(1 days);
        vmx.deal(stranger, 1 ether);
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawRequested(0, 1, address(coordinator), 0, 12);
        vm.prank(stranger);
        coordinator.requestReviewer{value: 0.2 ether}(id, 0, 1);
        _eq(stranger.balance, 1 ether - 0.0005 ether, "rest returned to the caller");
        Attempt memory a = _attempt(id, 0, 1);
        _eq(a.drawPlusOne, 1, "drawPlusOne");
        _eq(a.requestedAt, _now(), "requestedAt");
        _eq(a.submittedAt, _now() - 1 days, "submittedAt stays");
    }

    function test_requestReviewer_underpaid() public {
        _submitFree(id, escrow);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        coordinator.requestReviewer(id, 0, 1);
        vmx.deal(address(this), 1 ether);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        coordinator.requestReviewer{value: 0.0005 ether - 1}(id, 0, 1);
        _eq(_attempt(id, 0, 1).drawPlusOne, 0, "nothing recorded");
    }

    function _wantRequest(bytes4 error) private {
        vmx.deal(stranger, 1 ether);
        vm.prank(stranger);
        if (error != bytes4(0)) vm.expectRevert(error);
        coordinator.requestReviewer{value: 0.0005 ether}(id, 0, 1);
    }

    function test_requestReviewer_firstRequestAtDay14AndOneSecondLater() public {
        _submitFree(id, escrow);
        uint256 submitted = _now();
        vm.warp(submitted + 14 days + 1);
        _wantRequest(IReviewCoordinator.TooLate.selector);
        vm.warp(submitted + 14 days);
        _wantRequest(0);
        _eq(_attempt(id, 0, 1).requestedAt, submitted + 14 days, "accepted at the limit");
    }

    function test_requestReviewer_redrawAfterSixDays() public {
        uint256 first = _submit(id, escrow);
        uint256 asked = _now();
        _silence(first);
        vm.warp(asked + 6 days);
        _wantRequest(IReviewCoordinator.TooEarly.selector);
        vm.warp(asked + 6 days + 1);
        _wantRequest(0);
        _eq(_attempt(id, 0, 1).drawPlusOne, 2, "second draw");
    }

    /// @dev Three draws fit in 14 days: day 0, 6 and 12. The delay counts from the last request, not the first.
    function test_requestReviewer_threeDrawsFit() public {
        uint256 start = _now();
        uint256 draw = _submit(id, escrow);
        for (uint256 i = 1; i <= 2; ++i) {
            _silence(draw);
            vm.warp(start + i * (6 days + 1) - 1);
            _wantRequest(IReviewCoordinator.TooEarly.selector);
            vm.warp(start + i * (6 days + 1));
            _wantRequest(0);
            draw = pool.drawCount() - 1;
        }
        _silence(draw);
        _eq(draw, 2, "three draws");
        vm.warp(start + 18 days + 3);
        _wantRequest(IReviewCoordinator.TooLate.selector);
    }

    function test_requestReviewer_notWhileWaitingOrFound() public {
        uint256 draw = _submit(id, escrow);
        _skip(6 days + 1);
        _wantRequest(IReviewCoordinator.WrongState.selector);
        _process();
        _status(draw, IReviewerPool.Status.Failed);
        _wantRequest(0);
        _word(1, _wordFor(3, 12));
        _wantRequest(IReviewCoordinator.WrongState.selector);
        _process();
        _wantRequest(IReviewCoordinator.WrongState.selector);
        _decide(id, escrow, APPROVED);
        _wantRequest(IReviewCoordinator.WrongState.selector);
    }

    function test_requestReviewer_notWithoutASubmissionOrAfterSettling() public {
        _wantRequest(IReviewCoordinator.WrongState.selector);
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _wantRequest(IReviewCoordinator.WrongState.selector);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.requestReviewer{value: 0}(id, 0, 2);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.requestReviewer{value: 0}(id, 0, 0);
    }

    /// @dev Spec gap: rows 5.3 of these functions list no error for a project that does not exist. Submit, one row
    /// above, uses UnknownProject; "not submitted" would be WrongState. Both are accepted, success is not.
    function test_unknownProjectIsRefusedEverywhere() public {
        bytes32 nothing = keccak256("nothing");
        bytes4 unknown = IReviewCoordinator.UnknownProject.selector;
        bytes4 wrong = IReviewCoordinator.WrongState.selector;
        address at = address(coordinator);
        _refused(at, abi.encodeCall(coordinator.requestReviewer, (nothing, 0, 1)), unknown);
        _refused(at, abi.encodeCall(coordinator.decide, (nothing, 0, 1, APPROVED, keccak256("r"), "u")), wrong);
        _refused(at, abi.encodeCall(coordinator.settle, (nothing, 0, 1)), wrong);
        _refused(at, abi.encodeCall(coordinator.closeBudget, (nothing)), unknown);
    }

    /// @dev uint8 storage must not make attempt 257 mean attempt 1.
    function test_requestReviewer_largeNumbersDoNotWrap() public {
        _submitFree(id, escrow);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.requestReviewer(id, 0, 257);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.requestReviewer(id, 256, 1);
    }

    // ---------------------------------------------------------------- decide

    function _wantDecide(address who, IReviewCoordinator.Decision decision, bytes32 hash, string memory uri, bytes4 err)
        private
    {
        vm.prank(who);
        if (err != bytes4(0)) vm.expectRevert(err);
        coordinator.decide(id, 0, 1, decision, hash, uri);
    }

    function test_decide_approve() public {
        _drawn(id, escrow, 4);
        assertEq(coordinator.reviewerOf(id, 0, 1), reviewers[4]);
        _skip(1 hours);
        vmx.expectEmit(address(coordinator));
        emit IReviewCoordinator.Decided(id, 0, 1, reviewers[4], APPROVED, keccak256("r"), "ipfs://r");
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", 0);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        _yes(escrow.approved(), "approved");
        _eq(escrow.stageSince(), _now(), "clock starts at the decision");
        _eq(uint256(_attempt(id, 0, 1).decision), uint256(APPROVED), "decision");
        _yes(!_attempt(id, 0, 1).settled, "not settled");
        _yes(pool.seat(4).reviewing, "still held");
        _eq(pool.credit(reviewers[4]), 0, "no fee yet");
    }

    function test_decide_reject() public {
        _drawn(id, escrow, 4);
        vmx.expectEmit(address(coordinator));
        emit IReviewCoordinator.Decided(id, 0, 1, reviewers[4], REJECTED, keccak256("r"), "ipfs://r");
        _wantDecide(reviewers[4], REJECTED, keccak256("r"), "ipfs://r", 0);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        _yes(!escrow.approved(), "rejected");
        _eq(escrow.strikes(), 0, "no strike before the 3 days are over");
    }

    /// @dev Closes at once: 20 burnt from the budget, no fee, no cut, no strike, seat free, one attempt used.
    function test_decide_unavailable() public {
        _drawn(id, escrow, 4);
        uint256 burnt = token.balanceOf(BURN);
        IReviewerPool.Seat memory before = pool.seat(4);
        _skip(1 hours);
        vmx.recordLogs();
        _wantDecide(reviewers[4], UNAVAILABLE, keccak256("r"), "ipfs://r", 0);
        Log[] memory logs = vmx.getRecordedLogs();
        _oneLog(
            logs,
            address(coordinator),
            _topics(IReviewCoordinator.Decided.selector, id, bytes32(0)),
            abi.encode(uint256(1), reviewers[4], UNAVAILABLE, keccak256("r"), "ipfs://r"),
            "Decided"
        );
        _oneLog(
            logs,
            address(coordinator),
            _topics(IReviewCoordinator.Settled.selector, id, bytes32(0)),
            abi.encode(uint256(1)),
            "Settled"
        );
        IReviewerPool.Seat memory s = pool.seat(4);
        _eq(s.balance, before.balance, "balance untouched");
        _eq(s.reserve, before.reserve, "reserve untouched");
        _yes(!s.reviewing, "free");
        _eq(s.freedAt, _now(), "freedAt");
        _eq(s.cutAt, 0, "no cut");
        _eq(token.balanceOf(BURN) - burnt, 20e6, "burnt");
        _eq(coordinator.budget(id), 140e6, "budget 160 - 20");
        _eq(pool.credit(reviewers[4]), 0, "no fee");
        _eq(coordinator.openAttempts(id), 0, "open attempts");
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Undecided);
        _stage(escrow, IMilestoneEscrow.Stage.Working);
        _eq(escrow.strikes(), 0, "strikes");
        _eq(escrow.attempt(), 1, "one attempt used");
        _yes(_attempt(id, 0, 1).settled, "settled");
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.settle(id, 0, 1);
        _balanced();
    }

    function test_decide_noneIsNotADecision() public {
        _drawn(id, escrow, 4);
        _wantDecide(
            reviewers[4],
            IReviewCoordinator.Decision.None,
            keccak256("r"),
            "ipfs://r",
            IReviewCoordinator.WrongState.selector
        );
    }

    function test_decide_onlyTheDrawnWallet() public {
        _drawn(id, escrow, 4);
        address[4] memory callers = [creator, funder, reviewers[5], stranger];
        for (uint256 i = 0; i < 4; ++i) {
            _wantDecide(callers[i], APPROVED, keccak256("r"), "ipfs://r", IReviewCoordinator.Unauthorized.selector);
        }
    }

    function test_decide_badReport() public {
        _drawn(id, escrow, 4);
        bytes4 bad = IReviewCoordinator.BadEvidence.selector;
        for (uint256 i = 1; i <= 3; ++i) {
            IReviewCoordinator.Decision decision = IReviewCoordinator.Decision(i);
            _wantDecide(reviewers[4], decision, bytes32(0), "ipfs://r", bad);
            _wantDecide(reviewers[4], decision, keccak256("r"), "", bad);
            _wantDecide(reviewers[4], decision, keccak256("r"), _uri(257), bad);
        }
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), _uri(256), 0);
        _eq(uint256(_attempt(id, 0, 1).decision), uint256(APPROVED), "256 bytes accepted");
    }

    function test_decide_onlyOnce() public {
        _drawn(id, escrow, 4);
        _decide(id, escrow, APPROVED);
        for (uint256 i = 1; i <= 3; ++i) {
            _wantDecide(
                reviewers[4],
                IReviewCoordinator.Decision(i),
                keccak256("r"),
                "ipfs://r",
                IReviewCoordinator.WrongState.selector
            );
        }
    }

    /// @dev Decided once is decided, also while the money is stopped. Otherwise a reviewer who approved bad work and
    /// was challenged could switch to Unavailable and leave before the vote.
    function test_decide_notAgainWhileChallenged() public {
        _drawn(id, escrow, 4);
        _decide(id, escrow, APPROVED);
        _challengeFree(id, escrow, funder);
        for (uint256 i = 1; i <= 3; ++i) {
            _wantDecide(
                reviewers[4],
                IReviewCoordinator.Decision(i),
                keccak256("r"),
                "ipfs://r",
                IReviewCoordinator.WrongState.selector
            );
        }
        _eq(uint256(_attempt(id, 0, 1).decision), uint256(APPROVED), "decision");
        _yes(!_attempt(id, 0, 1).settled, "still open");
        _stage(escrow, IMilestoneEscrow.Stage.Challenged);
    }

    function test_decide_notBeforeSomebodyIsDrawn() public {
        bytes4 wrong = IReviewCoordinator.WrongState.selector;
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", wrong);
        uint256 draw = _submit(id, escrow);
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", wrong);
        _silence(draw);
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", wrong);
    }

    /// @dev Two days count from the moment processDraws found the reviewer, not from the request.
    function test_decide_atTwoDaysAndOneSecondLater() public {
        uint256 draw = _submit(id, escrow);
        _skip(10 hours);
        _word(draw, _wordFor(4, 12));
        _skip(20 hours);
        _process();
        uint256 found = _now();
        _eq(_resolvedAt(draw), found, "resolvedAt");
        vm.warp(found + 2 days + 1);
        for (uint256 i = 1; i <= 3; ++i) {
            _wantDecide(
                reviewers[4],
                IReviewCoordinator.Decision(i),
                keccak256("r"),
                "ipfs://r",
                IReviewCoordinator.TooLate.selector
            );
        }
        vm.warp(found + 2 days);
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", 0);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
    }

    /// @dev The slowest honest path (14 + 3 + 2 days) still ends before the escrow limit of 20 days.
    function test_decide_slowestPathFitsInTheEscrowLimit() public {
        _submitFree(id, escrow);
        uint256 submitted = _now();
        vm.warp(submitted + 14 days);
        _wantRequest(0);
        _word(0, _wordFor(4, 12));
        vm.warp(submitted + 17 days);
        _process();
        vm.warp(submitted + 19 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.expire();
        _wantDecide(reviewers[4], APPROVED, keccak256("r"), "ipfs://r", 0);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
    }
}
