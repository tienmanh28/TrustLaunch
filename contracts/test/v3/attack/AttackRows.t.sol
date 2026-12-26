// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {ReviewBase} from "../unit-review/ReviewBase.sol";

/// @dev A challenger that tries to settle its own case while the rest of its ETH comes back.
contract SettlingChallenger {
    IAppealCourt private immutable COURT;
    bool public tried;
    bool public worked;

    constructor(IAppealCourt court, address pool) {
        COURT = court;
        (bool ok,) = address(court.POOL().TOKEN())
            .call(abi.encodeWithSignature("approve(address,uint256)", pool, type(uint256).max));
        require(ok);
    }

    function challenge(bytes32 id) external payable {
        COURT.challenge{value: msg.value}(id, 0, keccak256("claim"), "ipfs://claim");
    }

    receive() external payable {
        tried = true;
        (worked,) = address(COURT).call(abi.encodeCall(COURT.settle, (0)));
    }
}

/// @notice One test for each row of section 10.2 that a contract can block. The name starts with the row id.
contract AttackRowsTest is ReviewBase {
    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    /// @dev What an attacker does to keep a seat busy: a fake project of the smallest size that draws this seat.
    function _lock(uint256 index) private returns (bytes32 fake, MilestoneEscrow fakeEscrow) {
        (fake, fakeEscrow) = _funded(_amounts(100 * UNIT));
        _drawn(fake, fakeEscrow, index);
        _yes(pool.seat(index).reviewing, "locked");
    }

    function _exit(uint256 seatId) private {
        address owner = pool.seatOwner(seatId);
        vm.prank(owner);
        pool.requestExit(seatId);
    }

    function _createFails(uint256[] memory amounts, bytes4 error) private {
        _give(creator, 400 * UNIT);
        uint64 deadline = uint64(_now() + 30 days);
        vm.prank(creator);
        vm.expectRevert(error);
        registry.createProject("bad", "ipfs://meta", keccak256("meta"), deadline, _terms(amounts));
    }

    // ---------------------------------------------------------------- S

    function test_S1_aRejectionReleasesTheReviewerWithoutAResubmission() public {
        _held(id, escrow, 0, false);
        _skip(3 days + 1);
        vm.prank(stranger);
        coordinator.settle(id, 0, 1);
        _yes(!pool.seat(0).reviewing, "free although nothing was submitted again");
        _stage(escrow, IMilestoneEscrow.Stage.Working);
        _exit(0);
        vm.prank(reviewers[0]);
        pool.withdrawSeat(0);
    }

    function test_S2_noNestedSettleWhileEthComesBack() public {
        _held(id, escrow, 0, true);
        SettlingChallenger attacker = new SettlingChallenger(court, address(pool));
        token.transfer(address(attacker), 75 * UNIT);
        attacker.challenge{value: 1 ether}(id);
        _yes(attacker.tried(), "the attack ran");
        _yes(!attacker.worked(), "the nested call was refused");
        _yes(!court.getCase(0).settled, "case still open");
        _eq(court.getCase(0).drawPlusOne, 2, "the panel is on its way");
        _stage(escrow, IMilestoneEscrow.Stage.Challenged);
        _eq(pool.funds(address(court)), 75e6, "the bond is at stake");
        _eq(pool.credit(address(attacker)), 0, "nothing came back");
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        _process();
        _judge(0, [1, 1, 1]);
        coordinator.settle(id, 0, 1);
        _eq(escrow.creatorCredit(), 500e6, "the approval survives");
    }

    function test_S3_deadSeatsAreRemovedByAnybody() public {
        _exit(3);
        _drawn(id, escrow, 5);
        _skip(2 days + 1);
        coordinator.settle(id, 0, 1);
        _eq(pool.liveSeats(), 12, "both dead seats still in the list");
        vm.prank(stranger);
        pool.prune(3);
        vm.prank(stranger);
        pool.prune(5);
        _eq(pool.liveSeats(), 10, "both gone");
        _eq(pool.seat(5).balance + pool.seat(5).reserve, 200e6, "money of a pruned seat stays");
    }

    function test_S4_aReturningWalletCannotJudgeItsOwnMilestone() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _exit(0);
        vm.prank(reviewers[0]);
        pool.withdrawSeat(0);
        uint256 fresh = _seat(reviewers[0]);
        _skip(7 days);
        _held(id, escrow, 1, true);
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, funder);
        _word(draw, _wordFor(pool.seat(fresh).position, pool.liveSeats()));
        _process();
        address[3] memory jurors = _jurors(caseId);
        for (uint256 i = 0; i < 3; ++i) {
            _yes(jurors[i] != reviewers[0], "sits on its own milestone");
        }
    }

    // ---------------------------------------------------------------- H

    function test_H1_fakeProjectsDoNotTakeJurorsAway() public {
        _held(id, escrow, 0, true);
        for (uint256 i = 1; i <= 3; ++i) {
            _lock(i);
        }
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        for (uint256 i = 1; i <= 3; ++i) {
            _yes(pool.seat(i).reviewing && pool.seat(i).duties == 1, "both kinds of work at once");
        }
        _judge(caseId, [2, 2, 2]);
        _result(escrow, 0, 1, IMilestoneEscrow.Result.ApprovalOverturned);
        _eq(pool.seat(1).balance, 200e6, "the review deposit is not at stake in a jury");
    }

    function test_H2_everySeatLockedAndStillAPanel() public {
        _held(id, escrow, 0, true);
        for (uint256 i = 1; i < 12; ++i) {
            _lock(i);
        }
        uint256 caseId = _panel(id, escrow, funder, [uint256(4), 5, 6]);
        _judge(caseId, [1, 1, 1]);
        _eq(pool.credit(funder), 0, "a free cancellation would return the bond");
        coordinator.settle(id, 0, 1);
        _eq(escrow.creatorCredit(), 500e6, "approval kept");
    }

    /// @dev The funder with a seat is never drawn, and a partner who rejects in bad faith is overturned.
    function test_H3_rejectingForTheRefund() public {
        _seat(funder);
        _skip(7 days);
        uint256 snapshot = pool.liveSeats();
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor([uint256(12), 12, 4], snapshot));
        _process();
        assertEq(_reviewer(id, escrow), reviewers[4]);
        _decide(id, escrow, REJECTED);
        uint256 caseId = _panel(id, escrow, creator, [uint256(1), 2, 3]);
        _judge(caseId, [2, 2, 2]);
        coordinator.settle(id, 0, 1);
        _eq(pool.seat(4).balance, 0, "the partner lost 200");
        _eq(pool.credit(reviewers[4]), 0, "and got no fee");
        _eq(pool.credit(creator), 115e6, "the creator was right");
        _eq(escrow.strikes(), 0, "no strike");
        _state(escrow, IMilestoneEscrow.ProjectState.Active);
        vm.prank(funder);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.refund();
    }

    function test_H4_rentedSeatsWaitSevenDays() public {
        uint256 fresh = _seat(stranger);
        uint256 matures = _now() + 7 days;
        uint256 word = _wordFor([uint256(12), 7, 8], 13);
        uint256 start = vmx.snapshotState();
        for (uint256 i = 0; i < 3; ++i) {
            // Right away, one second too early, and just in time.
            if (i > 0) vm.warp(matures - 2 + i);
            _word(_submit(id, escrow), word);
            _process();
            assertEq(_reviewer(id, escrow), i == 2 ? stranger : reviewers[7]);
            _yes(pool.seat(fresh).reviewing == (i == 2), "fresh seat");
            vmx.revertToState(start);
        }
    }

    // ---------------------------------------------------------------- M

    function test_M1_challengeWhileTheWrapperIsDown() public {
        _held(id, escrow, 0, true);
        wrapper.setBroken(true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        _skip(3 days);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.finalize();
        wrapper.setBroken(false);
        court.requestPanel{value: 0.0005 ether}(caseId);
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        _process();
        _judge(caseId, [2, 2, 2]);
        _eq(escrow.creatorCredit(), 0, "the bad approval is not paid");
        _result(escrow, 0, 1, IMilestoneEscrow.Result.ApprovalOverturned);
    }

    function test_M2_aFriendlyChallengeCannotEndTheThreePublicDays() public {
        _held(id, escrow, 0, true);
        uint256 decided = _now();
        uint256 caseId = _panel(id, escrow, stranger, [uint256(1), 2, 3]);
        for (uint256 i = 1; i <= 3; ++i) {
            _commit(caseId, reviewers[i], 1);
        }
        vm.warp(decided + 3 days);
        bytes32 salt = _salt(reviewers[1]);
        vm.prank(reviewers[1]);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.reveal(caseId, 1, salt);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.prank(funder);
        court.addEvidence(caseId, keccak256("late proof"), "ipfs://proof");
    }

    function test_M3_theLastSealDoesNotMoveTheOpening() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        uint256 end = _now() + 3 days;
        _commit(caseId, reviewers[1], 1);
        _commit(caseId, reviewers[2], 1);
        vm.warp(end);
        _commit(caseId, reviewers[3], 1);
        vm.warp(end + 1);
        _reveal(caseId, reviewers[1], 1);
        vm.warp(end + 1 days);
        _reveal(caseId, reviewers[2], 1);
        bytes32 salt = _salt(reviewers[3]);
        vm.warp(end + 1 days + 1);
        vm.prank(reviewers[3]);
        vm.expectRevert(IAppealCourt.TooLate.selector);
        court.reveal(caseId, 1, salt);
    }

    function test_M4_aDeadLinkCostsTheReviewerNothing() public {
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _eq(pool.seat(0).balance, 200e6, "deposit");
        _eq(pool.seat(0).reserve, 40e6, "reserve");
        _yes(!pool.seat(0).reviewing, "free");
        _eq(escrow.strikes(), 0, "no strike");
        _skip(30 days);
        _give(creator, 75 * UNIT);
        vm.prank(creator);
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        court.challenge(id, 0, keccak256("the file is back"), "ipfs://claim");
    }

    function test_M5_theReviewerWaitsForTheVerdictEvenAfterTenDays() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _vote(caseId, [2, 2, 2]);
        _skip(20 days);
        escrow.expire();
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.settle(id, 0, 1);
        _yes(pool.seat(0).reviewing, "still held for the vote");
        court.settle(caseId);
        _eq(pool.seat(0).balance, 0, "cut first");
        coordinator.settle(id, 0, 1);
        _exit(0);
        vm.prank(reviewers[0]);
        pool.withdrawSeat(0);
        _eq(pool.seat(0).reserve, 0, "nothing is stuck");
    }

    function test_M6_seatsOfAFailedDrawAreFree() public {
        _held(id, escrow, 0, true);
        for (uint256 i = 3; i < 12; ++i) {
            _exit(i);
        }
        _skip(1);
        (, uint256 draw) = _challenge(id, escrow, funder);
        _word(draw, 1);
        pool.processDraws(100);
        _status(draw, IReviewerPool.Status.Waiting);
        _eq(pool.seat(1).duties + pool.seat(2).duties, 2, "two chairs taken while the third is searched");
        pool.processDraws(156);
        _status(draw, IReviewerPool.Status.Failed);
        _eq(pool.seat(1).duties + pool.seat(2).duties, 0, "both free again");
        _exit(1);
        vm.prank(reviewers[1]);
        pool.withdrawSeat(1);
    }

    // ---------------------------------------------------------------- K

    function test_K1_oneSeatPerWallet() public {
        _give(reviewers[0], 480 * UNIT);
        vm.prank(reviewers[0]);
        vm.expectRevert(IReviewerPool.AlreadySeated.selector);
        pool.stake();
        _exit(0);
        vm.prank(reviewers[0]);
        uint256 second = pool.stake();
        // In the second of the exit the old seat still counts and the new one does not.
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor([uint256(12), 0, 1], 13));
        _process();
        (,, uint32[] memory seats) = pool.drawResult(draw);
        _eq(seats[0], 0, "the old seat");
        _yes(!pool.seat(second).reviewing, "never both");
    }

    function test_K2_aWrongRejectionHasNoExcuse() public {
        uint256 start = vmx.snapshotState();
        _held(id, escrow, 0, false);
        _judge(_panel(id, escrow, creator, [uint256(1), 2, 3]), [2, 2, 1]);
        _eq(pool.seat(0).balance, 0, "the whole 200");
        vmx.revertToState(start);
        // The honest way for a dead link: no strike, the creator pays 20 and nobody earns it.
        uint256 burnt = token.balanceOf(BURN);
        _drawn(id, escrow, 0);
        _decide(id, escrow, UNAVAILABLE);
        _eq(coordinator.budget(id), 60e6, "20 from the budget");
        _eq(token.balanceOf(BURN) - burnt, 20e6, "burnt");
        _eq(pool.credit(reviewers[0]), 0, "not paid");
    }

    function test_K3_drawsArePossibleFor14Days() public {
        for (uint256 i = 0; i < 12; ++i) {
            _lock(i);
        }
        uint256 submitted = _now();
        uint256 draw = _submit(id, escrow);
        _word(draw, 7);
        _process();
        _status(draw, IReviewerPool.Status.Failed);
        // The locked reviewers approve their fake projects and are free after the 3 days.
        for (uint256 i = 0; i < 12; ++i) {
            bytes32 fake = _fakeId(i + 2);
            MilestoneEscrow fakeEscrow = MilestoneEscrow(registry.escrowOf(fake));
            _decide(fake, fakeEscrow, APPROVED);
        }
        _skip(3 days + 1);
        for (uint256 i = 0; i < 12; ++i) {
            coordinator.settle(_fakeId(i + 2), 0, 1);
        }
        vm.warp(submitted + 14 days);
        coordinator.requestReviewer{value: 0.0005 ether}(id, 0, 1);
        _word(draw + 1, _wordFor(6, 12));
        _process();
        assertEq(_reviewer(id, escrow), reviewers[6]);
    }

    function _fakeId(uint256 number) private view returns (bytes32) {
        return keccak256(abi.encode(creator, keccak256(bytes(string.concat("project-", vmx.toString(number))))));
    }

    // ---------------------------------------------------------------- T

    /// @dev The word names a locked honest seat first and the partner of the attacker second.
    function test_T1_aLockedSeatDoesNotHandTheWorkToTheNext() public {
        _lock(2);
        uint256 asked = _now();
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor([uint256(2), 9, 9], 12));
        _process();
        _status(draw, IReviewerPool.Status.Failed);
        _yes(!pool.seat(9).reviewing, "the partner was not drawn");
        vm.warp(asked + 6 days);
        vm.expectRevert(IReviewCoordinator.TooEarly.selector);
        coordinator.requestReviewer{value: 0.0005 ether}(id, 0, 1);
        vm.warp(asked + 6 days + 1);
        coordinator.requestReviewer{value: 0.0005 ether}(id, 0, 1);
    }

    /// @dev The demo: 14 days of work, rejected on day 7, accepted on day 10. The deadline is then day 17.
    function test_T6_expireFollowsTheExtendedDeadline() public {
        IMilestoneEscrow.Terms[] memory terms = new IMilestoneEscrow.Terms[](1);
        terms[0] = IMilestoneEscrow.Terms(uint128(100 * UNIT), 14 days);
        _give(creator, 80 * UNIT);
        uint64 deadline = uint64(_now() + 30 days);
        vm.prank(creator);
        (bytes32 demo, address at) = registry.createProject("demo", "ipfs://meta", keccak256("meta"), deadline, terms);
        MilestoneEscrow demoEscrow = MilestoneEscrow(at);
        _fund(demoEscrow, funder, 100 * UNIT);
        uint256 funded = _now();
        vm.warp(funded + 7 days - 1);
        _held(demo, demoEscrow, 0, false);
        _skip(3 days + 1);
        _eq(_now(), funded + 10 days, "day 10");
        coordinator.settle(demo, 0, 1);
        vm.warp(funded + 14 days + 1);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        demoEscrow.expire();
        vm.warp(funded + 17 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        demoEscrow.expire();
        vm.warp(funded + 17 days + 1);
        demoEscrow.expire();
        _state(demoEscrow, IMilestoneEscrow.ProjectState.Refundable);
    }

    function test_T7_everyConditionOfReveal() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        uint256 end = _now() + 3 days;
        for (uint256 i = 1; i <= 3; ++i) {
            _commit(caseId, reviewers[i], 2);
        }
        _revealFails(caseId, reviewers[1], 2, IAppealCourt.TooEarly.selector);
        vm.warp(end + 1);
        _revealFails(caseId, stranger, 2, IAppealCourt.NotJuror.selector);
        _revealFails(caseId, reviewers[1], 1, IAppealCourt.BadReveal.selector);
        _revealFails(caseId, reviewers[1], 3, IAppealCourt.BadReveal.selector);
        _reveal(caseId, reviewers[1], 2);
        _revealFails(caseId, reviewers[1], 2, IAppealCourt.WrongState.selector);
        _reveal(caseId, reviewers[2], 2);
        vm.warp(end + 1 days + 1);
        _revealFails(caseId, reviewers[3], 2, IAppealCourt.TooLate.selector);
        court.settle(caseId);
        _revealFails(caseId, reviewers[3], 2, IAppealCourt.WrongState.selector);
    }

    function _revealFails(uint256 caseId, address who, uint8 vote, bytes4 error) private {
        bytes32 salt = _salt(who);
        vm.prank(who);
        vm.expectRevert(error);
        court.reveal(caseId, vote, salt);
    }

    // ---------------------------------------------------------------- V

    function test_V2_lockingThroughAnEmptyAppealCosts20() public {
        (bytes32 fake, MilestoneEscrow fakeEscrow) = _lock(0);
        _decide(fake, fakeEscrow, APPROVED);
        _skip(3 days);
        uint256 caseId = _challengeFree(fake, fakeEscrow, stranger);
        uint256 burnt = token.balanceOf(BURN);
        _skip(3 days + 1);
        court.settle(caseId);
        _eq(pool.credit(stranger), 55e6, "55 of 75 come back");
        _eq(token.balanceOf(BURN) - burnt, 20e6, "20 are gone");
        coordinator.settle(fake, 0, 1);
        _eq(coordinator.budget(fake), 60e6, "and the fee of 20 on top");
    }

    function test_V5_emptyListFailsAtOnceAndDoesNotBlockTheQueue() public {
        for (uint256 i = 0; i < 12; ++i) {
            _exit(i);
            pool.prune(i);
        }
        _eq(pool.liveSeats(), 0, "empty");
        uint256 draw = _submit(id, escrow);
        _seat(stranger);
        pool.processDraws(1);
        _status(draw, IReviewerPool.Status.Failed);
        _eq(pool.head(), draw + 1, "the queue moves on without a word");
    }

    function test_V5_threeSilentJurorsDoNotBlockTheCase() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        uint256 burnt = token.balanceOf(BURN);
        _judge(caseId, [0, 0, 0]);
        _eq(pool.credit(funder), 75e6, "bond");
        _eq(token.balanceOf(BURN) - burnt, 120e6, "burnt");
        _balanced();
    }

    function test_V7_aBusyQueueDoesNotBlockTopUp() public {
        _drawn(id, escrow, 0);
        uint256 before = _lockedLater();
        _skip(2 days + 1);
        coordinator.settle(id, 0, 1);
        uint256 cut = _now();
        _give(reviewers[0], 40 * UNIT);
        // A draw asked for in the very second of the cut may still pick this seat, so it must finish first.
        uint256 same = _askDraw(before);
        vm.prank(reviewers[0]);
        vm.expectRevert(IReviewerPool.Pending.selector);
        pool.topUp(0);
        _word(same, 5);
        _process();
        // The attacker keeps the queue busy with a later draw. That one can no longer pick the seat.
        _skip(1);
        (bytes32 other, MilestoneEscrow otherEscrow) = _funded(_amounts(100 * UNIT));
        uint256 later = _submit(other, otherEscrow);
        _yes(pool.head() == later && _now() > cut, "queue is busy");
        vm.prank(reviewers[0]);
        pool.topUp(0);
        _eq(pool.seat(0).balance, 200e6, "whole again");
        _eq(pool.seat(0).maturesAt, _now() + 7 days, "and waits 7 days");
        _word(later, _wordFor([uint256(0), 4, 4], 12));
        _process();
        assertEq(_reviewer(other, otherEscrow), reviewers[4]);
    }

    /// @dev A second funded project whose first draw is asked for later. Returns its number.
    function _lockedLater() private returns (uint256 number) {
        _funded(_amounts(100 * UNIT));
        number = slugCount;
    }

    function _askDraw(uint256 number) private returns (uint256) {
        bytes32 other = _fakeId(number);
        return _submit(other, MilestoneEscrow(registry.escrowOf(other)));
    }

    // ---------------------------------------------------------------- W

    function test_W1_noProjectAbove500() public {
        _createFails(_amounts(500 * UNIT + 1), IMilestoneEscrow.BadTerms.selector);
        _createFails(_amounts(250 * UNIT, 250 * UNIT + 1), IMilestoneEscrow.BadTerms.selector);
        uint256[] memory five = new uint256[](5);
        for (uint256 i = 0; i < 5; ++i) {
            five[i] = 500 * UNIT;
        }
        _createFails(five, IMilestoneEscrow.BadTerms.selector);
        (, MilestoneEscrow whole) = _project(_amounts(250 * UNIT, 250 * UNIT));
        _eq(whole.GOAL(), 500e6, "exactly 500 is allowed");
    }

    /// @dev With the same word the reviewer is the one an idle pool would give, or the draw fails.
    /// Up to 4 locked seats of 12: more would only repeat the same step and slow the test down.
    function testFuzz_W5_lockingNeverRedirectsADraw(uint256 word, uint256 seed) public {
        bool[12] memory locked;
        uint256 count = seed % 5;
        for (uint256 i = 0; i < count; ++i) {
            uint256 index = uint256(keccak256(abi.encode(seed, i))) % 12;
            if (locked[index]) continue;
            locked[index] = true;
            _lock(index);
        }
        uint256 expected = uint256(keccak256(abi.encode(word, uint256(0)))) % 12;
        uint256 draw = _submit(id, escrow);
        _word(draw, word);
        _process();
        if (locked[expected]) {
            _status(draw, IReviewerPool.Status.Failed);
        } else {
            _status(draw, IReviewerPool.Status.Found);
            assertEq(_reviewer(id, escrow), reviewers[expected]);
        }
    }

    function test_W6_aRemovedSeatIsNotSeatZeroOfTheList() public {
        _exit(5);
        pool.prune(5);
        _eq(pool.seat(5).position, type(uint32).max, "out of the list");
        _eq(pool.seat(0).position, 0, "0 is a real place");
        vm.expectRevert(IReviewerPool.NothingToDo.selector);
        pool.prune(5);
        vm.prank(reviewers[5]);
        pool.withdrawSeat(5);
        _eq(pool.liveSeats(), 11, "nobody else was removed");
        assertEq(pool.seatOwner(5), reviewers[5]);
    }

    // ---------------------------------------------------------------- X, Y

    function test_X1_noMilestoneBelow100() public {
        _createFails(_amounts(100 * UNIT - 1), IMilestoneEscrow.BadTerms.selector);
        _createFails(_amounts(400 * UNIT, 100 * UNIT - 1), IMilestoneEscrow.BadTerms.selector);
        (, MilestoneEscrow small) = _project(_amounts(100 * UNIT));
        _eq(small.GOAL(), 100e6, "exactly 100 is allowed");
    }

    /// @dev Old clocks of milestone 0 must not end milestone 1 early.
    function test_Y2_theSecondMilestoneStartsWithFreshClocks() public {
        (bytes32 two, MilestoneEscrow both) = _funded(_amounts(200 * UNIT, 300 * UNIT));
        _held(two, both, 0, false);
        _submitFree(two, both);
        _silence(_ask(two, 2));
        _skip(13 days + 1);
        coordinator.settle(two, 0, 2);
        _held(two, both, 1, true);
        _skip(10 days);
        escrow = both;
        both.finalize();
        uint256 started = _now();
        _eq(both.workDeadline(), started + 30 days, "workDeadline of milestone 1");
        _eq(both.attempt(), 0, "attempt");
        _eq(both.strikes(), 0, "strikes");
        vm.warp(started + 30 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        both.expire();
        _submitFree(two, both);
        _eq(both.stageSince(), started + 30 days, "stageSince");
        _eq(both.challengedAt(), 0, "challengedAt");
        vm.warp(started + 50 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        both.expire();
        vm.warp(started + 50 days + 1);
        both.expire();
        _result(both, 1, 1, IMilestoneEscrow.Result.Undecided);
        _state(both, IMilestoneEscrow.ProjectState.Active);
        vm.warp(both.workDeadline() + 1);
        both.expire();
        _eq(both.refundPool(), 300e6, "only the open milestone goes back");
        _eq(both.creatorCredit(), 200e6, "the released one stays");
    }

    function _ask(bytes32 project, uint256 attempt) private returns (uint256) {
        coordinator.requestReviewer{value: 0.0005 ether}(project, 0, attempt);
        return pool.drawCount() - 1;
    }

    function test_Y3_settleBeforeTheNextSubmissionFreesTheReviewer() public {
        (bytes32 two, MilestoneEscrow both) = _funded(_amounts(200 * UNIT, 300 * UNIT));
        _held(two, both, 0, true);
        _skip(3 days + 1);
        uint256 start = vmx.snapshotState();
        for (uint256 i = 0; i < 2; ++i) {
            if (i == 0) both.finalize();
            else coordinator.settle(two, 0, 1);
            _skip(1);
            uint256 draw = _submit(two, both);
            _word(draw, _wordFor(0, 12));
            _process();
            _status(draw, i == 0 ? IReviewerPool.Status.Failed : IReviewerPool.Status.Found);
            vmx.revertToState(start);
        }
    }

    function test_Y6_countingAndClosing() public {
        (bytes32 two, MilestoneEscrow both) = _funded(_amounts(200 * UNIT, 300 * UNIT));
        _eq(both.current(), 0, "milestones count from 0");
        for (uint256 i = 0; i < 2; ++i) {
            _held(two, both, 0, true);
            _eq(both.attempt(), 1, "attempts count from 1");
            _skip(3 days + 1);
            coordinator.settle(two, i, 1);
            _skip(1);
        }
        _state(both, IMilestoneEscrow.ProjectState.Completed);
        _eq(both.current(), 1, "stays at the last milestone");
        coordinator.closeBudget(two);
        _eq(pool.credit(creator), 120e6, "160 - 2 * 20");
        vm.expectRevert(IReviewCoordinator.WrongState.selector);
        coordinator.closeBudget(two);
    }
}
