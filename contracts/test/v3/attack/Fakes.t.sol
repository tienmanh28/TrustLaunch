// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {MockWrapper} from "../base/MockWrapper.sol";
import {ReviewBase} from "../unit-review/ReviewBase.sol";
import {Refuser} from "./Puppets.sol";

interface IRawFulfill {
    function rawFulfillRandomWords(uint256 requestId, uint256[] calldata words) external;
}

/// @notice Contracts that pretend to be part of the set, words that should not count, and payers that refuse ETH.
contract FakesTest is ReviewBase {
    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
        (id, escrow) = _one();
    }

    function _fails(address from, address target, bytes memory data, bytes memory error) private {
        vm.prank(from);
        vm.expectRevert(error);
        (bool reverted,) = target.call(data);
        _yes(reverted, "expectRevert saw the revert");
    }

    // ---------------------------------------------------------------- fake escrow

    /// @dev Real code and real Coordinator, but not made by the Registry: nothing in the set will work with it.
    function test_escrowDeployedByHand() public {
        MilestoneEscrow fake = new MilestoneEscrow(
            creator,
            address(coordinator),
            IERC20(address(token)),
            uint64(_now() + 30 days),
            _terms(_amounts(100 * UNIT))
        );
        _fund(fake, funder, 100 * UNIT);
        _state(fake, IMilestoneEscrow.ProjectState.Active);
        assertEq(registry.projectOf(address(fake)), bytes32(0));
        bytes32[2] memory guesses = [bytes32(uint256(uint160(address(fake)))), keccak256(abi.encode(address(fake)))];
        for (uint256 i = 0; i < 2; ++i) {
            vm.prank(creator);
            vm.expectRevert(IReviewCoordinator.UnknownProject.selector);
            coordinator.submit(guesses[i], 0, keccak256("e"), "ipfs://e");
            _give(funder, 75 * UNIT);
            vm.prank(funder);
            vm.expectRevert(IAppealCourt.UnknownProject.selector);
            court.challenge(guesses[i], 0, keccak256("c"), "ipfs://c");
        }
        // The real project of the same creator never touches the fake one.
        _drawn(id, escrow, 0);
        _stage(fake, IMilestoneEscrow.Stage.Working);
        _eq(fake.attempt(), 0, "attempt of the fake");
        bytes memory only = abi.encodePacked(IReviewCoordinator.Unauthorized.selector);
        bytes memory data = abi.encodeCall(coordinator.openBudget, (guesses[0], creator, 1));
        _fails(address(fake), address(coordinator), data, only);
        data = abi.encodeCall(coordinator.onChallenge, (id, 0, funder));
        _fails(address(fake), address(coordinator), data, only);
        data = abi.encodeCall(coordinator.onVerdict, (id, 0, 1, IReviewCoordinator.Verdict.Overturned));
        _fails(address(fake), address(coordinator), data, only);
    }

    // ---------------------------------------------------------------- fake module

    function test_poolRefusesEveryFakeModule() public {
        _held(id, escrow, 0, true);
        _panel(id, escrow, funder, [uint256(1), 2, 3]);
        address[7] memory fakes =
            [stranger, creator, reviewers[0], address(registry), address(escrow), address(wrapper), address(pool)];
        bytes[7] memory calls = [
            abi.encodeCall(pool.requestDraw, (0, 1, stranger)),
            abi.encodeCall(pool.collect, (funder, UNIT)),
            abi.encodeCall(pool.pay, (stranger, UNIT)),
            abi.encodeCall(pool.burn, (UNIT)),
            abi.encodeCall(pool.slashReview, (0, 1, address(court))),
            abi.encodeCall(pool.slashJuror, (1, 1)),
            abi.encodeCall(pool.release, (0))
        ];
        for (uint256 i = 0; i < 7; ++i) {
            for (uint256 k = 0; k < 7; ++k) {
                _fails(fakes[i], address(pool), calls[k], abi.encodePacked(IReviewerPool.OnlyModule.selector));
            }
        }
        _balanced();
    }

    /// @dev Each module has its own duties: the Court cannot cut a review deposit, the Coordinator no jury reserve.
    function test_modulesCannotDoEachOthersWork() public {
        _held(id, escrow, 0, true);
        _panel(id, escrow, funder, [uint256(1), 2, 3]);
        bytes memory only = abi.encodePacked(IReviewerPool.OnlyModule.selector);
        bytes memory nothing = abi.encodePacked(IReviewerPool.NothingToDo.selector);
        (address a, address b, address p) = (address(coordinator), address(court), address(pool));
        _fails(b, p, abi.encodeCall(pool.slashReview, (0, 1, b)), only);
        _fails(a, p, abi.encodeCall(pool.slashJuror, (1, 1)), only);
        _fails(a, p, abi.encodeCall(pool.slashReview, (0, 1, stranger)), only);
        // Seat 0 reviews and judges nothing, seat 1 judges and reviews nothing.
        _fails(a, p, abi.encodeCall(pool.slashReview, (1, 1, a)), nothing);
        _fails(a, p, abi.encodeCall(pool.release, (1)), nothing);
        _fails(b, p, abi.encodeCall(pool.slashJuror, (0, 1)), nothing);
        _fails(b, p, abi.encodeCall(pool.release, (0)), nothing);
        _balanced();
    }

    function test_escrowListensOnlyToTheCoordinator() public {
        bytes[5] memory calls = [
            abi.encodeCall(IMilestoneEscrow.onSubmit, ()),
            abi.encodeCall(IMilestoneEscrow.onDecision, (true)),
            abi.encodeCall(IMilestoneEscrow.onChallenge, ()),
            abi.encodeCall(IMilestoneEscrow.onVerdict, (true)),
            abi.encodeCall(IMilestoneEscrow.onUndecided, ())
        ];
        address[6] memory fakes = [stranger, creator, funder, address(court), address(pool), address(registry)];
        for (uint256 i = 0; i < 6; ++i) {
            for (uint256 k = 0; k < 5; ++k) {
                _fails(fakes[i], address(escrow), calls[k], abi.encodePacked(IMilestoneEscrow.Unauthorized.selector));
            }
        }
    }

    // ---------------------------------------------------------------- words

    function _fulfill(address from, uint256 requestId, uint256[] memory words) private returns (bool ok) {
        vm.prank(from);
        (ok,) = address(pool).call(abi.encodeCall(IRawFulfill.rawFulfillRandomWords, (requestId, words)));
    }

    function _words(uint256 word) private pure returns (uint256[] memory words) {
        words = new uint256[](1);
        words[0] = word;
    }

    function test_onlyTheWrapperBringsWords() public {
        uint256 draw = _submit(id, escrow);
        MockWrapper other = new MockWrapper();
        address[4] memory fakes = [stranger, address(other), address(coordinator), creator];
        for (uint256 i = 0; i < 4; ++i) {
            // The error is the one of Chainlink's consumer base: who called, and who may.
            _fails(
                fakes[i],
                address(pool),
                abi.encodeCall(IRawFulfill.rawFulfillRandomWords, (draw + 1, _words(7))),
                abi.encodeWithSignature("OnlyVRFWrapperCanFulfill(address,address)", fakes[i], address(wrapper))
            );
        }
        vm.expectRevert(IReviewerPool.NothingToDo.selector);
        pool.processDraws(256);
        _status(draw, IReviewerPool.Status.Waiting);
    }

    function test_wordAtOneDayAndOneSecondLater() public {
        uint256 draw = _submit(id, escrow);
        uint256 asked = _now();
        uint256 start = vmx.snapshotState();
        vm.warp(asked + 1 days);
        _yes(_word(draw, _wordFor(4, 12)), "callback");
        _process();
        assertEq(_reviewer(id, escrow), reviewers[4]);
        vmx.revertToState(start);
        vm.warp(asked + 1 days + 1);
        _yes(_word(draw, _wordFor(4, 12)), "a late callback does not revert");
        _process();
        _status(draw, IReviewerPool.Status.Failed);
        _yes(_word(draw, _wordFor(4, 12)), "nor does one after the end");
        _status(draw, IReviewerPool.Status.Failed);
        _yes(!pool.seat(4).reviewing, "nobody was locked");
    }

    function test_theSecondWordIsIgnored() public {
        uint256 draw = _submit(id, escrow);
        _word(draw, _wordFor(4, 12));
        _yes(_word(draw, _wordFor(9, 12)), "second callback does not revert");
        _process();
        assertEq(_reviewer(id, escrow), reviewers[4]);
        _yes(_word(draw, _wordFor(9, 12)), "third neither");
        assertEq(_reviewer(id, escrow), reviewers[4]);
        _yes(!pool.seat(9).reviewing, "seat 9");
    }

    function test_unknownAndEmptyAnswersAreIgnored() public {
        uint256 draw = _submit(id, escrow);
        uint256[3] memory unknown = [uint256(0), 2, type(uint256).max];
        for (uint256 i = 0; i < 3; ++i) {
            _yes(_fulfill(address(wrapper), unknown[i], _words(_wordFor(9, 12))), "no revert");
        }
        _yes(_fulfill(address(wrapper), draw + 1, new uint256[](0)), "no revert without words");
        vm.expectRevert(IReviewerPool.NothingToDo.selector);
        pool.processDraws(256);
        _word(draw, _wordFor(4, 12));
        _process();
        assertEq(_reviewer(id, escrow), reviewers[4]);
    }

    // ---------------------------------------------------------------- tokens and ETH sent by mistake

    struct Outcome {
        uint256 bond;
        uint256 creatorGot;
        uint256 funderGot;
        uint256 juror;
        uint256 burnt;
        uint256 surplus;
        uint256 pool;
    }

    /// @dev Everything from funding to the last withdrawal: one overturned approval, then the project runs out.
    function _wholeLife() private returns (Outcome memory o) {
        (id, escrow) = _project(_amounts(300 * UNIT));
        address[7] memory all = _contracts();
        if (mistakes) {
            for (uint256 i = 0; i < 7; ++i) {
                token.transfer(all[i], 123_456_789);
                vmx.deal(all[i], all[i].balance + 3 ether);
            }
        }
        _fund(escrow, funder, 100 * UNIT);
        _state(escrow, IMilestoneEscrow.ProjectState.Funding);
        _fund(escrow, funder, 200 * UNIT);
        _state(escrow, IMilestoneEscrow.ProjectState.Active);
        _held(id, escrow, 0, true);
        uint256 caseId = _panel(id, escrow, funder, [uint256(1), 2, 3]);
        // _challenge sets the wallet to 100 ETH and sends 0.01.
        o.surplus = funder.balance - (100 ether - 0.01 ether);
        uint256 before = token.balanceOf(BURN);
        _judge(caseId, [2, 2, 1]);
        o.burnt = token.balanceOf(BURN) - before;
        coordinator.settle(id, 0, 1);
        vm.warp(escrow.workDeadline() + 1);
        escrow.expire();
        coordinator.closeBudget(id);
        o.creatorGot = pool.credit(creator);
        o.bond = pool.credit(funder);
        o.juror = pool.credit(reviewers[1]);
        o.funderGot = token.balanceOf(funder);
        vm.prank(funder);
        escrow.refund();
        o.funderGot = token.balanceOf(funder) - o.funderGot;
        o.pool = _owed();
    }

    bool private mistakes;

    function _contracts() private view returns (address[7] memory) {
        return [
            address(pool),
            address(coordinator),
            address(court),
            address(registry),
            address(credential),
            address(wrapper),
            address(escrow)
        ];
    }

    function test_moneySentByMistakeChangesNothing() public {
        uint256 start = vmx.snapshotState();
        Outcome memory clean = _wholeLife();
        _eq(clean.surplus, 0.0095 ether, "surplus");
        _eq(clean.bond, 115e6, "bond and bounty");
        _eq(clean.funderGot, 300e6, "refund");
        _balanced();
        vmx.revertToState(start);
        mistakes = true;
        Outcome memory dirty = _wholeLife();
        assertEq(keccak256(abi.encode(dirty)), keccak256(abi.encode(clean)));
        address[7] memory all = _contracts();
        for (uint256 i = 0; i < 7; ++i) {
            uint256 owed = all[i] == address(pool) ? _owed() : 0;
            _eq(token.balanceOf(all[i]) - owed, 123_456_789, "the mistake stays where it was sent");
            _yes(all[i].balance >= 3 ether, "forced ETH is never paid out");
        }
        _eq(address(pool).balance, 3 ether, "and never used for a draw");
    }

    // ---------------------------------------------------------------- a payer that refuses ETH

    function test_refuser_asCreator() public {
        creator = address(new Refuser());
        (bytes32 other, MilestoneEscrow otherEscrow) = _funded(_amounts(100 * UNIT));
        uint256 draws = pool.drawCount();
        vm.prank(creator);
        vm.expectRevert(IReviewerPool.RefundFailed.selector);
        coordinator.submit{value: 0.0005 ether + 1}(other, 0, keccak256("e"), "ipfs://e");
        _stage(otherEscrow, IMilestoneEscrow.Stage.Working);
        _eq(pool.drawCount(), draws, "no draw");
        uint256 start = vmx.snapshotState();
        vm.prank(creator);
        coordinator.submit{value: 0.0005 ether}(other, 0, keccak256("e"), "ipfs://e");
        _eq(pool.drawCount(), draws + 1, "the exact price works");
        vmx.revertToState(start);
        _submitFree(other, otherEscrow);
        vm.prank(creator);
        vm.expectRevert(IReviewerPool.RefundFailed.selector);
        coordinator.requestReviewer{value: 0.0005 ether + 1}(other, 0, 1);
        coordinator.requestReviewer{value: 0.0005 ether + 1}(other, 0, 1);
        _eq(pool.drawCount(), draws + 1, "anybody else can pay");
    }

    function test_refuser_asChallenger() public {
        _held(id, escrow, 0, true);
        address payer = address(new Refuser());
        _give(payer, 75 * UNIT);
        vm.prank(payer);
        vm.expectRevert(IReviewerPool.RefundFailed.selector);
        court.challenge{value: 0.0005 ether + 1}(id, 0, keccak256("c"), "ipfs://c");
        _eq(token.balanceOf(payer), 75e6, "bond not taken");
        _stage(escrow, IMilestoneEscrow.Stage.Held);
        vm.prank(payer);
        uint256 caseId = court.challenge(id, 0, keccak256("c"), "ipfs://c");
        vm.prank(payer);
        vm.expectRevert(IReviewerPool.RefundFailed.selector);
        court.requestPanel{value: 0.0005 ether + 1}(caseId);
        court.requestPanel{value: 0.0005 ether + 1}(caseId);
        _word(1, _wordFor([uint256(1), 2, 3], 12));
        _process();
        _judge(caseId, [2, 2, 2]);
        coordinator.settle(id, 0, 1);
        vm.prank(payer);
        pool.claim();
        // The panel was paid for by this test, so the bounty of 40 is not the challenger's.
        _eq(token.balanceOf(payer), 75e6, "paid in tokens like everybody");
        _eq(pool.credit(address(this)), 40e6, "bounty of the caller");
    }
}
