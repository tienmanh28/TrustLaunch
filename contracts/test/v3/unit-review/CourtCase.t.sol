// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {Log} from "../base/V3Base.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @notice Section 5.4: who may do what in a case, and every deadline at the limit and one second later.
contract CourtCaseTest is ReviewBase {
    bytes32 private constant CLAIM = keccak256("claim");

    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    // ---------------------------------------------------------------- challenge

    function _wantChallenge(address who, bytes4 error) private {
        _give(who, 75 * UNIT);
        vm.prank(who);
        if (error != bytes4(0)) vm.expectRevert(error);
        court.challenge(id, 0, CLAIM, "ipfs://claim");
    }

    function test_challenge_withoutEth() public {
        _held(id, escrow, 0, true);
        uint256 decided = _now();
        _skip(1 days);
        _give(funder, 75 * UNIT);
        uint256 before = token.balanceOf(funder);
        vmx.expectEmit(address(court));
        emit IAppealCourt.Challenged(0, id, 0, 1, funder, CLAIM, "ipfs://claim");
        vm.prank(funder);
        uint256 caseId = court.challenge(id, 0, CLAIM, "ipfs://claim");
        _eq(caseId, 0, "caseId");
        _eq(court.caseCount(), 1, "caseCount");
        _eq(before - token.balanceOf(funder), 75e6, "bond");
        _eq(pool.funds(address(court)), 75e6, "funds of the Court");
        IAppealCourt.Case memory c = court.getCase(0);
        assertEq(c.projectId, id);
        assertEq(c.challenger, funder);
        _eq(c.drawPlusOne, 0, "no draw");
        _eq(c.milestone, 0, "milestone");
        _eq(c.attempt, 1, "attempt");
        _eq(c.challengedAt, _now(), "challengedAt");
        _eq(c.publicUntil, decided + 3 days, "publicUntil");
        _yes(!c.settled && c.reveals == 0, "open");
        _stage(escrow, IMilestoneEscrow.Stage.Challenged);
        _eq(escrow.challengedAt(), _now(), "escrow clock");
        _yes(_attempt(id, 0, 1).challenged, "challenged flag");
        _balanced();
    }

    function test_challenge_withEthAsksForThreeAndReturnsTheRest() public {
        _held(id, escrow, 0, true);
        _give(funder, 75 * UNIT);
        vmx.deal(funder, 1 ether);
        vmx.recordLogs();
        vm.prank(funder);
        uint256 caseId = court.challenge{value: 0.4 ether}(id, 0, CLAIM, "ipfs://claim");
        Log[] memory logs = vmx.getRecordedLogs();
        _oneLog(
            logs,
            address(pool),
            _topics(IReviewerPool.DrawRequested.selector, bytes32(uint256(1)), bytes32(uint256(2))),
            abi.encode(address(court), caseId, uint32(12)),
            "DrawRequested"
        );
        _eq(funder.balance, 1 ether - 0.0005 ether, "rest returned");
        _eq(court.getCase(caseId).drawPlusOne, 2, "drawPlusOne");
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        _process();
        (,, uint32[] memory seats) = pool.drawResult(1);
        _eq(seats.length, 3, "three jurors");
        for (uint256 i = 1; i <= 3; ++i) {
            _eq(pool.seat(i).duties, 1, "duties");
            _yes(!pool.seat(i).reviewing, "a jury does not lock the review part");
        }
    }

    function test_challenge_underpaid() public {
        _held(id, escrow, 0, true);
        _give(funder, 75 * UNIT);
        uint256 before = token.balanceOf(funder);
        vm.prank(funder);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        court.challenge{value: 0.0005 ether - 1}(id, 0, CLAIM, "ipfs://claim");
        _eq(token.balanceOf(funder), before, "bond not taken");
        _stage(escrow, IMilestoneEscrow.Stage.Held);
    }

    function test_challenge_needsTheBond() public {
        _held(id, escrow, 0, true);
        token.transfer(stranger, 75e6 - 1);
        vm.prank(stranger);
        token.approve(address(pool), type(uint256).max);
        vm.prank(stranger);
        vm.expectRevert(MockUSDC.InsufficientBalance.selector);
        court.challenge(id, 0, CLAIM, "ipfs://claim");
        token.transfer(stranger, 1);
        vm.prank(stranger);
        token.approve(address(pool), 75e6 - 1);
        vm.prank(stranger);
        vm.expectRevert(MockUSDC.InsufficientAllowance.selector);
        court.challenge(id, 0, CLAIM, "ipfs://claim");
        _stage(escrow, IMilestoneEscrow.Stage.Held);
    }

    function test_challenge_approval_everybodyButCreatorAndReviewer() public {
        _held(id, escrow, 0, true);
        _wantChallenge(creator, IReviewCoordinator.Unauthorized.selector);
        _wantChallenge(reviewers[0], IReviewCoordinator.Unauthorized.selector);
        address[3] memory allowed = [funder, stranger, reviewers[5]];
        uint256 start = vmx.snapshotState();
        for (uint256 i = 0; i < 3; ++i) {
            _wantChallenge(allowed[i], 0);
            assertEq(court.getCase(0).challenger, allowed[i]);
            vmx.revertToState(start);
        }
    }

    function test_challenge_rejection_onlyTheCreator() public {
        _held(id, escrow, 0, false);
        address[4] memory refused = [funder, stranger, reviewers[0], reviewers[5]];
        for (uint256 i = 0; i < 4; ++i) {
            _wantChallenge(refused[i], IReviewCoordinator.Unauthorized.selector);
        }
        _wantChallenge(creator, 0);
        assertEq(court.getCase(0).challenger, creator);
    }

    function test_challenge_badEvidence() public {
        _held(id, escrow, 0, true);
        _badChallenge(bytes32(0), "ipfs://claim");
        _badChallenge(CLAIM, "");
        _badChallenge(CLAIM, _uri(257));
        _give(funder, 75 * UNIT);
        vm.prank(funder);
        court.challenge(id, 0, CLAIM, _uri(256));
    }

    function _badChallenge(bytes32 hash, string memory uri) private {
        _give(funder, 75 * UNIT);
        vm.prank(funder);
        vm.expectRevert(IAppealCourt.BadEvidence.selector);
        court.challenge(id, 0, hash, uri);
    }

    function test_challenge_unknownProject() public {
        _give(funder, 75 * UNIT);
        vm.prank(funder);
        vm.expectRevert(IAppealCourt.UnknownProject.selector);
        court.challenge(keccak256("nothing"), 0, CLAIM, "ipfs://claim");
    }

    function test_challenge_onlyAHeldDecision() public {
        bytes4 wrong = IReviewCoordinator.WrongState.selector;
        _wantChallenge(funder, wrong);
        _drawn(id, escrow, 0);
        _wantChallenge(funder, wrong);
        _decide(id, escrow, APPROVED);
        _give(funder, 75 * UNIT);
        vm.prank(funder);
        vm.expectRevert(wrong);
        court.challenge(id, 1, CLAIM, "ipfs://claim");
        vm.prank(funder);
        vm.expectRevert(wrong);
        court.challenge(id, 256, CLAIM, "ipfs://claim");
        _wantChallenge(funder, 0);
        _wantChallenge(stranger, wrong);
    }

    function test_challenge_atThreeDaysAndOneSecondLater() public {
        _held(id, escrow, 0, true);
        uint256 decided = _now();
        vm.warp(decided + 3 days + 1);
        _wantChallenge(funder, IMilestoneEscrow.TooLate.selector);
        vm.warp(decided + 3 days);
        _wantChallenge(funder, 0);
        vm.warp(decided + 3 days + 1);
        vm.expectRevert(IMilestoneEscrow.WrongState.selector);
        escrow.finalize();
    }

    /// @dev One challenge per decision: after "uphold" the decision goes back to Held but cannot be challenged again.
    function test_challenge_onlyOncePerDecision() public {
        _held(id, escrow, 0, true);
        _judge(_panel(id, escrow, funder, [uint256(1), 2, 3]), [1, 1, 1]);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        _give(stranger, 75 * UNIT);
        vm.prank(stranger);
        (bool ok,) = address(court).call(abi.encodeCall(court.challenge, (id, 0, CLAIM, "ipfs://claim")));
        _yes(!ok, "no second challenge");
        escrow.finalize();
    }

    // ---------------------------------------------------------------- requestPanel

    function _wantPanel(uint256 caseId, bytes4 error) private {
        vmx.deal(stranger, 1 ether);
        vm.prank(stranger);
        if (error != bytes4(0)) vm.expectRevert(error);
        court.requestPanel{value: 0.01 ether}(caseId);
        if (error == bytes4(0)) _eq(stranger.balance, 1 ether - 0.0005 ether, "rest returned to the caller");
    }

    function test_requestPanel_atThreeDaysAndOneSecondLater() public {
        _held(id, escrow, 0, true);
        _skip(1 days);
        uint256 caseId = _challengeFree(id, escrow, funder);
        uint256 challenged = _now();
        vm.warp(challenged + 3 days + 1);
        _wantPanel(caseId, IAppealCourt.TooLate.selector);
        vm.warp(challenged + 3 days);
        _wantPanel(caseId, 0);
        _eq(court.getCase(caseId).drawPlusOne, 2, "drawPlusOne");
        vm.warp(challenged + 3 days + 1);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
    }

    /// @dev Unlike a reviewer draw there is no waiting time after a failed panel draw.
    function test_requestPanel_againRightAfterAFailedDraw() public {
        _held(id, escrow, 0, true);
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, funder);
        _wantPanel(caseId, IAppealCourt.WrongState.selector);
        _silence(draw);
        _wantPanel(caseId, 0);
        _word(draw + 1, _wordFor([uint256(1), 2, 3], 12));
        _wantPanel(caseId, IAppealCourt.WrongState.selector);
        _process();
        _wantPanel(caseId, IAppealCourt.WrongState.selector);
        _judge(caseId, [1, 1, 1]);
        _wantPanel(caseId, IAppealCourt.WrongState.selector);
    }

    function test_requestPanel_underpaid() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        court.requestPanel(caseId);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        court.requestPanel{value: 0.0005 ether - 1}(caseId);
        _eq(court.getCase(caseId).drawPlusOne, 0, "still counts as never asked");
    }

    // ---------------------------------------------------------------- unknown case

    function test_unknownCase() public {
        bytes4 wrong = IAppealCourt.WrongState.selector;
        _held(id, escrow, 0, true);
        _panel(id, escrow, funder, [uint256(1), 2, 3]);
        for (uint256 i = 0; i < 2; ++i) {
            uint256 caseId = i == 0 ? 1 : type(uint256).max;
            vm.expectRevert(wrong);
            court.requestPanel{value: 0.01 ether}(caseId);
            vm.expectRevert(wrong);
            court.addEvidence(caseId, CLAIM, "ipfs://claim");
            vm.prank(reviewers[1]);
            vm.expectRevert(wrong);
            court.commit(caseId, CLAIM);
            vm.prank(reviewers[1]);
            vm.expectRevert(wrong);
            court.reveal(caseId, 1, CLAIM);
            vm.expectRevert(wrong);
            court.settle(caseId);
        }
    }

    // ---------------------------------------------------------------- addEvidence

    function test_addEvidence_anyoneUntilSettled() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        address[4] memory from = [creator, stranger, reviewers[0], reviewers[1]];
        for (uint256 i = 0; i < 4; ++i) {
            vmx.expectEmit(address(court));
            emit IAppealCourt.EvidenceAdded(caseId, from[i], CLAIM, "ipfs://copy");
            vm.prank(from[i]);
            court.addEvidence(caseId, CLAIM, "ipfs://copy");
        }
        _vote(caseId, [1, 1, 1]);
        court.addEvidence(caseId, CLAIM, _uri(256));
        court.settle(caseId);
        vm.expectRevert(IAppealCourt.WrongState.selector);
        court.addEvidence(caseId, CLAIM, "ipfs://copy");
    }

    function test_addEvidence_badEvidence() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        vm.expectRevert(IAppealCourt.BadEvidence.selector);
        court.addEvidence(caseId, bytes32(0), "ipfs://copy");
        vm.expectRevert(IAppealCourt.BadEvidence.selector);
        court.addEvidence(caseId, CLAIM, "");
        vm.expectRevert(IAppealCourt.BadEvidence.selector);
        court.addEvidence(caseId, CLAIM, _uri(257));
    }

    // ---------------------------------------------------------------- commit

    function _wantCommit(uint256 caseId, address who, bytes32 sealedVote, bytes4 error) private {
        vm.prank(who);
        if (error != bytes4(0)) vm.expectRevert(error);
        court.commit(caseId, sealedVote);
    }

    function test_commit_oncePerJuror() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _wantCommit(caseId, reviewers[1], bytes32(0), IAppealCourt.WrongState.selector);
        vmx.expectEmit(address(court));
        emit IAppealCourt.Committed(caseId, reviewers[2]);
        _wantCommit(caseId, reviewers[2], CLAIM, 0);
        assertEq(court.getCase(caseId).sealedVotes[1], CLAIM);
        _wantCommit(caseId, reviewers[2], keccak256("other"), IAppealCourt.WrongState.selector);
        assertEq(court.getCase(caseId).sealedVotes[1], CLAIM);
        address[4] memory outsiders = [creator, funder, reviewers[0], reviewers[4]];
        for (uint256 i = 0; i < 4; ++i) {
            _wantCommit(caseId, outsiders[i], CLAIM, IAppealCourt.NotJuror.selector);
        }
    }

    function test_commitAndReveal_needAPanel() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _challengeFree(id, escrow, funder);
        bytes4 wrong = IAppealCourt.WrongState.selector;
        _wantCommit(caseId, reviewers[1], CLAIM, wrong);
        _wantReveal(caseId, reviewers[1], 1, wrong);
        _wantPanel(caseId, 0);
        _wantCommit(caseId, reviewers[1], CLAIM, wrong);
        _wantReveal(caseId, reviewers[1], 1, wrong);
        _silence(1);
        _wantCommit(caseId, reviewers[1], CLAIM, wrong);
        _wantReveal(caseId, reviewers[1], 1, wrong);
    }

    function _wantReveal(uint256 caseId, address who, uint8 vote, bytes4 error) private {
        bytes32 salt = _salt(who);
        vm.prank(who);
        if (error != bytes4(0)) vm.expectRevert(error);
        court.reveal(caseId, vote, salt);
    }

    /// @dev Panel found at once, so the 3 public days end last and are the end of sealing.
    function test_deadlines_whenThePublicDaysEndLast() public {
        _held(id, escrow, 0, true);
        uint256 decided = _now();
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _checkDeadlines(caseId, decided + 3 days);
    }

    /// @dev Panel found two days after the challenge: resolvedAt + 2 days is later than the public days.
    function test_deadlines_whenThePanelComesLate() public {
        _held(id, escrow, 0, true);
        _skip(1 days);
        uint256 caseId = _challengeFree(id, escrow, funder);
        _skip(1 days + 12 hours);
        _wantPanel(caseId, 0);
        _skip(3 hours);
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        _skip(9 hours);
        _process();
        _checkDeadlines(caseId, _now() + 2 days);
    }

    /// @dev Both ends are the same second: found exactly one day after the decision.
    function test_deadlines_whenBothEndTogether() public {
        _held(id, escrow, 0, true);
        uint256 decided = _now();
        _skip(1 days);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        _checkDeadlines(caseId, decided + 3 days);
    }

    function _checkDeadlines(uint256 caseId, uint256 end) private {
        (address a, address b, address c) = (reviewers[1], reviewers[2], reviewers[3]);
        bytes32 sealedB = court.voteHash(caseId, b, 1, _salt(b));
        _commit(caseId, a, 1);
        vm.warp(end);
        _wantReveal(caseId, a, 1, IAppealCourt.TooEarly.selector);
        uint256 atEnd = vmx.snapshotState();
        vm.warp(end + 1);
        _wantCommit(caseId, b, sealedB, IAppealCourt.TooLate.selector);
        vmx.revertToState(atEnd);
        vm.warp(end);
        _wantCommit(caseId, b, sealedB, 0);
        _commit(caseId, c, 2);
        vm.warp(end + 1);
        vmx.expectEmit(address(court));
        emit IAppealCourt.Revealed(caseId, a, 1);
        _wantReveal(caseId, a, 1, 0);
        _eq(court.getCase(caseId).reveals, 1, "reveals");
        _eq(court.getCase(caseId).votes[0], 1, "vote");
        vm.warp(end + 1 days);
        _wantReveal(caseId, b, 1, 0);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(end + 1 days + 1);
        _wantReveal(caseId, c, 2, IAppealCourt.TooLate.selector);
        court.settle(caseId);
        _eq(pool.seat(3).reserve, 0, "a sealed vote that was never opened counts as silence");
        _eq(pool.seat(1).reserve + pool.seat(2).reserve, 80e6, "the others keep their reserve");
    }

    // ---------------------------------------------------------------- reveal

    function test_reveal_mustMatchTheSealedVote() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        (address a, address b, address c) = (reviewers[1], reviewers[2], reviewers[3]);
        _commit(caseId, a, 1);
        _commit(caseId, b, 2);
        vm.warp(_sealEnd(caseId) + 1);
        bytes4 bad = IAppealCourt.BadReveal.selector;
        _wantReveal(caseId, a, 0, bad);
        _wantReveal(caseId, a, 2, bad);
        _wantReveal(caseId, a, 3, bad);
        vm.prank(a);
        vm.expectRevert(bad);
        court.reveal(caseId, 1, keccak256("wrong salt"));
        _wantReveal(caseId, c, 1, bad);
        _wantReveal(caseId, reviewers[4], 1, IAppealCourt.NotJuror.selector);
        _wantReveal(caseId, funder, 1, IAppealCourt.NotJuror.selector);
        _wantReveal(caseId, a, 1, 0);
        _wantReveal(caseId, a, 1, IAppealCourt.WrongState.selector);
        _eq(court.getCase(caseId).reveals, 1, "counted once");
    }

    /// @dev A vote value outside 1 and 2 is refused even when the hash matches it.
    function test_reveal_sealedNonsenseCannotBeOpened() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        uint8[3] memory nonsense = [0, 3, 255];
        for (uint256 i = 0; i < 3; ++i) {
            address juror = reviewers[i + 1];
            bytes32 sealedVote =
                keccak256(abi.encode(block.chainid, address(court), caseId, juror, nonsense[i], _salt(juror)));
            _wantCommit(caseId, juror, sealedVote, 0);
        }
        vm.warp(_sealEnd(caseId) + 1);
        for (uint256 i = 0; i < 3; ++i) {
            _wantReveal(caseId, reviewers[i + 1], nonsense[i], IAppealCourt.BadReveal.selector);
        }
    }

    /// @dev Copying somebody's sealed vote does not help: the hash holds the juror's address.
    function test_reveal_copiedVoteCannotBeOpened() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        (address a, address b) = (reviewers[1], reviewers[2]);
        bytes32 sealedVote = court.voteHash(caseId, a, 2, _salt(a));
        _wantCommit(caseId, a, sealedVote, 0);
        _wantCommit(caseId, b, sealedVote, 0);
        vm.warp(_sealEnd(caseId) + 1);
        _wantReveal(caseId, a, 2, 0);
        bytes32 salt = _salt(a);
        vm.prank(b);
        vm.expectRevert(IAppealCourt.BadReveal.selector);
        court.reveal(caseId, 2, salt);
    }

    function testFuzz_voteHashFollowsTheSpec(uint256 caseId, address juror, uint8 vote, bytes32 salt) public view {
        assertEq(
            court.voteHash(caseId, juror, vote, salt),
            keccak256(abi.encode(block.chainid, address(court), caseId, juror, vote, salt))
        );
    }

    // ---------------------------------------------------------------- settle

    function test_settle_earlyOnlyWithThreeOpenVotes() public {
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        for (uint256 i = 1; i <= 3; ++i) {
            _commit(caseId, reviewers[i], 1);
        }
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(_sealEnd(caseId) + 1);
        for (uint256 i = 1; i <= 3; ++i) {
            vm.expectRevert(IAppealCourt.TooEarly.selector);
            court.settle(caseId);
            _reveal(caseId, reviewers[i], 1);
        }
        vmx.expectEmit(address(court));
        emit IAppealCourt.CaseSettled(caseId, 1);
        vm.prank(stranger);
        court.settle(caseId);
        _yes(court.getCase(caseId).settled, "settled");
        vm.expectRevert(IAppealCourt.WrongState.selector);
        court.settle(caseId);
        _wantReveal(caseId, reviewers[1], 1, IAppealCourt.WrongState.selector);
        for (uint256 i = 1; i <= 3; ++i) {
            _eq(pool.seat(i).duties, 0, "jurors released");
        }
        _yes(pool.seat(0).reviewing, "the reviewer is released by the Coordinator");
    }

    function test_settle_verdictNumbersInTheEvent() public {
        uint8[3][3] memory votes = [[1, 2, 0], [2, 1, 1], [2, 2, 0]];
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        uint256 start = vmx.snapshotState();
        for (uint8 verdict = 0; verdict < 3; ++verdict) {
            _vote(caseId, votes[verdict]);
            vm.warp(_sealEnd(caseId) + 1 days + 1);
            vmx.expectEmit(address(court));
            emit IAppealCourt.CaseSettled(caseId, verdict);
            court.settle(caseId);
            vmx.revertToState(start);
        }
    }

    function test_settle_neverAsked_atThreeDaysAndOneSecondLater() public {
        _held(id, escrow, 0, true);
        _skip(2 days);
        uint256 caseId = _challengeFree(id, escrow, funder);
        uint256 challenged = _now();
        vm.warp(challenged + 3 days);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(challenged + 3 days + 1);
        vmx.expectEmit(address(court));
        emit IAppealCourt.CaseSettled(caseId, 0);
        court.settle(caseId);
        _result(escrow, 0, 1, IMilestoneEscrow.Result.Undecided);
    }

    /// @dev A failed draw still leaves the rest of the 3 days to ask again.
    function test_settle_failedDraw_atThreeDaysAndOneSecondLater() public {
        _held(id, escrow, 0, true);
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, funder);
        uint256 challenged = _now();
        _silence(draw);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(challenged + 3 days);
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(challenged + 3 days + 1);
        court.settle(caseId);
        _eq(pool.credit(funder), 75e6, "whole bond");
    }

    /// @dev Slowest case: 3 days to ask, 3 to process, 2 to seal, 1 to open. Still inside the 10 days.
    function test_settle_slowestCaseFitsInTheEscrowLimit() public {
        _held(id, escrow, 0, true);
        _skip(3 days);
        uint256 caseId = _challengeFree(id, escrow, funder);
        uint256 challenged = _now();
        vm.warp(challenged + 3 days);
        _wantPanel(caseId, 0);
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        vm.warp(challenged + 6 days);
        _process();
        for (uint256 i = 1; i <= 2; ++i) {
            _commit(caseId, reviewers[i], 1);
        }
        vm.warp(challenged + 9 days);
        for (uint256 i = 1; i <= 2; ++i) {
            _reveal(caseId, reviewers[i], 1);
        }
        vm.expectRevert(IAppealCourt.TooEarly.selector);
        court.settle(caseId);
        vm.warp(challenged + 9 days + 1);
        court.settle(caseId);
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        coordinator.settle(id, 0, 1);
        _eq(escrow.creatorCredit(), 500e6, "an upheld approval is paid");
    }
}
