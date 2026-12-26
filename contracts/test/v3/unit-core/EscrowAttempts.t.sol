// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {EscrowTestBase} from "./EscrowTestBase.sol";

/// @notice What each step of an attempt writes and emits, and how attempts add up (spec 5.2, 2.6).
contract EscrowAttemptsTest is EscrowTestBase {
    IMilestoneEscrow.ProjectState private constant ACTIVE = IMilestoneEscrow.ProjectState.Active;
    IMilestoneEscrow.ProjectState private constant REFUNDABLE = IMilestoneEscrow.ProjectState.Refundable;
    IMilestoneEscrow.ProjectState private constant COMPLETED = IMilestoneEscrow.ProjectState.Completed;

    function setUp() public {
        _setUpToken();
        _openFunded();
    }

    // ---------------------------------------------------------------- one step at a time

    function test_onSubmit_opensAnAttempt() public {
        _skip(4 days);
        _expectStage(0, 1, IMilestoneEscrow.Stage.InReview);
        _onSubmit();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.InReview);
        _assertCounts(0, 1, 0);
        assertEq(escrow.stageSince(), START + 4 days);
        assertEq(escrow.challengedAt(), 0);
        assertEq(escrow.workDeadline(), START + 30 days);
        _assertResult(0, 1, IMilestoneEscrow.Result.None);
    }

    function test_onDecision_holdsAndRestartsTheClock() public {
        _onSubmit();
        _skip(2 days);
        uint256 saved = vmx.snapshotState();
        _expectStage(0, 1, IMilestoneEscrow.Stage.Held);
        _onDecision(true);
        assertTrue(escrow.approved());
        assertEq(escrow.stageSince(), START + 2 days);
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Held);
        assertEq(escrow.creatorCredit(), 0);

        assertTrue(vmx.revertToState(saved));
        _expectStage(0, 1, IMilestoneEscrow.Stage.Held);
        _onDecision(false);
        assertTrue(!escrow.approved());
        assertEq(escrow.stageSince(), START + 2 days);
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Held);
        assertEq(escrow.strikes(), 0);
    }

    /// @dev Readers must not see "approved" for work that nobody has looked at yet.
    function test_onSubmit_forgetsTheDecisionOfTheLastAttempt() public {
        _onSubmit();
        _onDecision(true);
        assertTrue(escrow.approved());
        _onChallenge();
        _onVerdict(false);
        _onSubmit();
        assertTrue(!escrow.approved());
    }

    function test_onDecision_overwritesTheFlagOfTheLastAttempt() public {
        _onSubmit();
        _onDecision(true);
        _onChallenge();
        _onVerdict(false);
        _onSubmit();
        _onDecision(false);
        assertTrue(!escrow.approved());
        _skip(3 days + 1);
        escrow.finalize();
        _assertResult(0, 2, IMilestoneEscrow.Result.Rejected);
        assertEq(escrow.creatorCredit(), 0);
    }

    function test_onChallenge_doesNotMoveStageSince() public {
        _onSubmit();
        _onDecision(true);
        _skip(2 days);
        _expectStage(0, 1, IMilestoneEscrow.Stage.Challenged);
        _onChallenge();
        assertEq(escrow.challengedAt(), START + 2 days);
        assertEq(escrow.stageSince(), START);
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Challenged);
    }

    /// @dev An early verdict must not shorten the 3 public days, which count from the approval.
    function test_upheldApproval_keepsTheOldClock() public {
        _onSubmit();
        _skip(1 days);
        _onDecision(true);
        _skip(1 days);
        _onChallenge();
        _skip(1 hours);
        _expectStage(0, 1, IMilestoneEscrow.Stage.Held);
        _onVerdict(true);
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Held);
        assertTrue(escrow.approved());
        assertEq(escrow.stageSince(), START + 1 days);
        _assertResult(0, 1, IMilestoneEscrow.Result.None);
        assertEq(escrow.creatorCredit(), 0);
        vm.warp(START + 4 days);
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.finalize();
        vm.warp(START + 4 days + 1);
        escrow.finalize();
        _assertResult(0, 1, IMilestoneEscrow.Result.Released);
    }

    function test_upheldApproval_afterThePublicDaysReleasesAtOnce() public {
        _onSubmit();
        _onDecision(true);
        _skip(3 days);
        _onChallenge();
        _skip(10 days);
        _onVerdict(true);
        assertEq(escrow.stageSince(), START);
        escrow.finalize();
        assertEq(escrow.creatorCredit(), 100e6);
    }

    /// @dev One challenge per decision, also when the public days are not over.
    function test_upheldApproval_cannotBeChallengedAgain() public {
        _onSubmit();
        _onDecision(true);
        _onChallenge();
        _onVerdict(true);
        vm.prank(COORD);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.onChallenge();
    }

    function _heldThenVerdict(bool approve, bool upheld, IMilestoneEscrow.Result result, uint256 strikes) private {
        _onSubmit();
        _onDecision(approve);
        _onChallenge();
        _expectEnd(0, 1, result);
        _onVerdict(upheld);
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _assertResult(0, 1, result);
        _assertCounts(0, 1, strikes);
        assertEq(escrow.creatorCredit(), 0);
    }

    function test_verdict_overturnedApprovalIsAStrike() public {
        _heldThenVerdict(true, false, IMilestoneEscrow.Result.ApprovalOverturned, 1);
    }

    function test_verdict_upheldRejectionIsAStrike() public {
        _heldThenVerdict(false, true, IMilestoneEscrow.Result.Rejected, 1);
    }

    function test_verdict_overturnedRejectionIsNoStrikeAndPaysNothing() public {
        _heldThenVerdict(false, false, IMilestoneEscrow.Result.RejectionOverturned, 0);
    }

    function test_undecided_fromReviewAndFromAppeal() public {
        _onSubmit();
        _expectEnd(0, 1, IMilestoneEscrow.Result.Undecided);
        _onUndecided();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _assertCounts(0, 1, 0);
        _assertResult(0, 1, IMilestoneEscrow.Result.Undecided);
        _onSubmit();
        _onDecision(true);
        _onChallenge();
        _expectEnd(0, 2, IMilestoneEscrow.Result.Undecided);
        _onUndecided();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _assertCounts(0, 2, 0);
        _assertResult(0, 2, IMilestoneEscrow.Result.Undecided);
    }

    function test_expire_inReviewAndChallengedAreUndecided() public {
        _onSubmit();
        _skip(20 days + 1);
        _expectEnd(0, 1, IMilestoneEscrow.Result.Undecided);
        escrow.expire();
        _assertCounts(0, 1, 0);
        _onSubmit();
        _onDecision(true);
        _skip(3 days);
        _onChallenge();
        _skip(10 days + 1);
        _expectEnd(0, 2, IMilestoneEscrow.Result.Undecided);
        escrow.expire();
        _assertCounts(0, 2, 0);
        _assertResult(0, 1, IMilestoneEscrow.Result.Undecided);
        _assertResult(0, 2, IMilestoneEscrow.Result.Undecided);
    }

    function test_finalize_rejection() public {
        _onSubmit();
        _onDecision(false);
        _skip(3 days + 1);
        _expectEnd(0, 1, IMilestoneEscrow.Result.Rejected);
        vm.prank(stranger);
        escrow.finalize();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _assertCounts(0, 1, 1);
        _assertResult(0, 1, IMilestoneEscrow.Result.Rejected);
    }

    // ---------------------------------------------------------------- submitting over a rejection

    function _submitOverRejection(uint256 wait, uint256 expectedDeadline) private {
        _onSubmit();
        _onDecision(false);
        _skip(wait);
        uint256 at = _now();
        _expectEnd(0, 1, IMilestoneEscrow.Result.Rejected);
        _expectStage(0, 2, IMilestoneEscrow.Stage.InReview);
        _onSubmit();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.InReview);
        _assertCounts(0, 2, 1);
        _assertResult(0, 1, IMilestoneEscrow.Result.Rejected);
        _assertResult(0, 2, IMilestoneEscrow.Result.None);
        assertEq(escrow.stageSince(), at);
        assertEq(escrow.workDeadline(), expectedDeadline);
    }

    function test_submitOverRejection_insideThePublicDays() public {
        _submitOverRejection(1 days, START + 30 days);
    }

    function test_submitOverRejection_afterThePublicDays() public {
        _submitOverRejection(3 days + 1, START + 30 days);
    }

    /// @dev Nobody called finalize for months. The deadline is extended first and compared after, so it still works.
    function test_submitOverRejection_longAfterTheWorkDeadline() public {
        _submitOverRejection(100 days, START + 107 days);
    }

    function test_submitOverRejection_thirdStrikeMustUseFinalize() public {
        _strike();
        _strike();
        _onSubmit();
        _onDecision(false);
        vm.prank(COORD);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.onSubmit();
        // The failed call changed nothing: the rejection is still held and finalize is the way on.
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Held);
        _assertCounts(0, 3, 2);
        _assertResult(0, 3, IMilestoneEscrow.Result.None);
        _skip(3 days + 1);
        escrow.finalize();
        _assertState(REFUNDABLE);
    }

    function test_submitOverRejection_fourthAttemptMustUseFinalize() public {
        for (uint256 i = 0; i < 3; ++i) {
            _onSubmit();
            _onUndecided();
        }
        _onSubmit();
        _onDecision(false);
        vm.prank(COORD);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.onSubmit();
        _skip(3 days + 1);
        _expectEnd(0, 4, IMilestoneEscrow.Result.Rejected);
        _expectState(REFUNDABLE);
        escrow.finalize();
        _assertCounts(0, 4, 1);
        assertEq(escrow.refundPool(), 300e6);
    }

    // ---------------------------------------------------------------- retry time

    function test_retryKeepsALaterWorkDeadline() public {
        vm.warp(START + 23 days - 1);
        _onSubmit();
        _onUndecided();
        assertEq(escrow.workDeadline(), START + 30 days);
    }

    function test_retryExtendsTo7DaysFromNow() public {
        vm.warp(START + 23 days);
        _onSubmit();
        _onUndecided();
        assertEq(escrow.workDeadline(), START + 30 days);
        _skip(1);
        _onSubmit();
        _onUndecided();
        assertEq(escrow.workDeadline(), START + 30 days + 1);
        // The extended deadline is the one that counts, at the last second and one second later.
        vm.warp(START + 30 days + 1);
        uint256 saved = vmx.snapshotState();
        _onSubmit();
        assertEq(escrow.attempt(), 3);
        assertTrue(vmx.revertToState(saved));
        vm.expectRevert(IMilestoneEscrow.TooEarly.selector);
        escrow.expire();
        _skip(1);
        vm.prank(COORD);
        vm.expectRevert(IMilestoneEscrow.TooLate.selector);
        escrow.onSubmit();
        _expectState(REFUNDABLE);
        escrow.expire();
        assertEq(escrow.refundPool(), 300e6);
    }

    /// @dev Every way to fail an attempt gives the same extension.
    function test_retryExtensionAfterEveryKindOfFailure() public {
        for (uint256 kind = 0; kind < 6; ++kind) {
            uint256 saved = vmx.snapshotState();
            vm.warp(START + 30 days);
            _onSubmit();
            if (kind == 0) {
                _onUndecided();
            } else if (kind == 1) {
                _skip(20 days + 1);
                escrow.expire();
            } else if (kind == 2) {
                _onDecision(false);
                _skip(3 days + 1);
                escrow.finalize();
            } else {
                _onDecision(kind == 3);
                _onChallenge();
                _skip(5 days);
                _onVerdict(kind == 4);
            }
            _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
            assertEq(escrow.workDeadline(), _now() + 7 days);
            assertTrue(vmx.revertToState(saved));
        }
    }

    // ---------------------------------------------------------------- limits

    function test_threeRejectionsEndTheProject() public {
        _strike();
        _strike();
        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _onSubmit();
        _onDecision(false);
        _skip(3 days + 1);
        _expectEnd(0, 3, IMilestoneEscrow.Result.Rejected);
        _expectState(REFUNDABLE);
        escrow.finalize();
        _assertState(REFUNDABLE);
        _assertCounts(0, 3, 3);
        assertEq(escrow.refundPool(), 300e6);
    }

    function test_strikesMixBothKinds() public {
        _strike();
        _onSubmit();
        _onDecision(true);
        _onChallenge();
        _onVerdict(false);
        assertEq(escrow.strikes(), 2);
        _onSubmit();
        _onDecision(false);
        _onChallenge();
        _expectEnd(0, 3, IMilestoneEscrow.Result.Rejected);
        _expectState(REFUNDABLE);
        _onVerdict(true);
        _assertCounts(0, 3, 3);
        assertEq(escrow.refundPool(), 300e6);
    }

    function test_fourUndecidedAttemptsEndTheProjectWithoutStrikes() public {
        for (uint256 i = 0; i < 3; ++i) {
            _onSubmit();
            _onUndecided();
            _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        }
        _onSubmit();
        _expectEnd(0, 4, IMilestoneEscrow.Result.Undecided);
        _expectState(REFUNDABLE);
        _onUndecided();
        _assertCounts(0, 4, 0);
        assertEq(escrow.refundPool(), 300e6);
    }

    function test_fourthAttemptEndsByExpireToo() public {
        for (uint256 i = 0; i < 3; ++i) {
            _onSubmit();
            _onUndecided();
        }
        _onSubmit();
        _skip(20 days + 1);
        _expectState(REFUNDABLE);
        escrow.expire();
        _assertCounts(0, 4, 0);
        assertEq(escrow.refundPool(), 300e6);
    }

    function test_overturnedRejectionsAreNotStrikesButUseAttempts() public {
        for (uint256 i = 1; i <= 4; ++i) {
            _assertState(ACTIVE);
            _onSubmit();
            _onDecision(false);
            _onChallenge();
            _onVerdict(false);
            _assertCounts(0, i, 0);
            _assertResult(0, i, IMilestoneEscrow.Result.RejectionOverturned);
        }
        _assertState(REFUNDABLE);
    }

    function test_twoStrikesAndTwoUndecidedEndAtTheFourthAttempt() public {
        _strike();
        _onSubmit();
        _onUndecided();
        _strike();
        _assertCounts(0, 3, 2);
        _assertState(ACTIVE);
        _onSubmit();
        _onUndecided();
        _assertCounts(0, 4, 2);
        _assertState(REFUNDABLE);
    }

    function test_fourthAttemptCanStillBeReleased() public {
        _strike();
        _strike();
        _onSubmit();
        _onUndecided();
        _onSubmit();
        _onDecision(true);
        _skip(3 days + 1);
        escrow.finalize();
        _assertResult(0, 4, IMilestoneEscrow.Result.Released);
        _assertCounts(1, 0, 0);
        assertEq(escrow.creatorCredit(), 100e6);
    }

    // ---------------------------------------------------------------- next milestone

    function test_releaseStartsTheNextMilestoneClean() public {
        // Leave marks on every variable of the first milestone: a strike, a challenge, an extended deadline.
        vm.warp(START + 29 days);
        _onSubmit();
        _onDecision(true);
        _onChallenge();
        _onVerdict(false);
        _onSubmit();
        _onDecision(true);
        _skip(1 days);
        _onChallenge();
        _onVerdict(true);
        _skip(5 days);
        _expectEnd(0, 2, IMilestoneEscrow.Result.Released);
        vm.prank(stranger);
        escrow.finalize();
        uint256 releasedAt = START + 35 days;

        _assertPlace(ACTIVE, IMilestoneEscrow.Stage.Working);
        _assertCounts(1, 0, 0);
        assertEq(escrow.workDeadline(), releasedAt + 30 days);
        assertEq(escrow.creatorCredit(), 100e6);
        assertEq(escrow.refundPool(), 0);
        _assertResult(0, 1, IMilestoneEscrow.Result.ApprovalOverturned);
        _assertResult(0, 2, IMilestoneEscrow.Result.Released);
        _assertResult(1, 1, IMilestoneEscrow.Result.None);

        _skip(2 days);
        _expectStage(1, 1, IMilestoneEscrow.Stage.InReview);
        _onSubmit();
        assertEq(escrow.stageSince(), releasedAt + 2 days);
        assertEq(escrow.challengedAt(), 0);
        _onDecision(true);
        // The challenge of milestone 0 must not use up the one challenge of this decision.
        _onChallenge();
        assertEq(escrow.challengedAt(), releasedAt + 2 days);
    }

    /// @dev The clock of the second milestone runs from the release, with its own duration, not from funding.
    function test_nextMilestoneUsesItsOwnWorkDuration() public {
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6, 100e6));
        terms[1].workDuration = 11 days;
        escrow = new MilestoneEscrow(creator, COORD, IERC20(address(token)), uint64(_now() + 30 days), terms);
        _pay(funder, 200e6);
        assertEq(escrow.workDeadline(), START + 30 days);
        _onSubmit();
        _onDecision(true);
        _skip(50 days);
        escrow.finalize();
        assertEq(escrow.workDeadline(), START + 61 days);
    }

    function test_strikesOfOneMilestoneDoNotCountForTheNext() public {
        _strike();
        _strike();
        _release();
        _strike();
        _strike();
        _assertState(ACTIVE);
        _assertCounts(1, 2, 2);
        _onSubmit();
        _onUndecided();
        _assertState(ACTIVE);
        _release();
        _assertState(COMPLETED);
        _assertResult(1, 4, IMilestoneEscrow.Result.Released);
    }

    function test_lastReleaseCompletes() public {
        _release();
        _onSubmit();
        _onDecision(true);
        _skip(3 days + 1);
        _expectEnd(1, 1, IMilestoneEscrow.Result.Released);
        _expectState(COMPLETED);
        escrow.finalize();
        _assertState(COMPLETED);
        assertEq(escrow.current(), 1);
        assertEq(escrow.creatorCredit(), 300e6);
        assertEq(escrow.refundPool(), 0);
        assertEq(escrow.raised(), 300e6);
        _assertResult(1, 1, IMilestoneEscrow.Result.Released);
        assertEq(uint256(escrow.stage()), uint256(IMilestoneEscrow.Stage.Working));
    }
}
