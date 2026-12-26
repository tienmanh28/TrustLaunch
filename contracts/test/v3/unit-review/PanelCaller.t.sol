// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {AppealCourt} from "../../../src/v3/AppealCourt.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {ReviewBase} from "./ReviewBase.sol";

/// @dev Asks for a panel and, while the rest of its ETH comes back, notes what the Court already says.
contract CuriousCaller {
    AppealCourt private immutable COURT;
    uint256 private caseId;
    uint32 public drawSeen;
    bool public excludedSeen;
    uint256 public refund;

    constructor(AppealCourt court) {
        COURT = court;
    }

    function ask(uint256 id) external payable {
        caseId = id;
        COURT.requestPanel{value: msg.value}(id);
    }

    receive() external payable {
        refund = msg.value;
        drawSeen = COURT.getCase(caseId).drawPlusOne;
        excludedSeen = COURT.isExcluded(caseId, address(this));
    }
}

/// @notice Section 2.4, "the bounty follows whoever paid for the panel" (review finding C-1).
/// The first two tests are the finding itself and the trap that comes with its fix.
contract PanelCallerTest is ReviewBase {
    bytes32 private id;
    MilestoneEscrow private escrow;
    address private constant FRONT = address(0xF401);
    address private constant CALLER = address(0xCA11);

    function setUp() public {
        _world();
        (id, escrow) = _one();
        _held(id, escrow, 0, true);
    }

    /// @dev The books of the base only know the usual wallets.
    function _owed() internal view override returns (uint256) {
        return super._owed() + pool.credit(FRONT) + pool.credit(CALLER);
    }

    function _ask(uint256 caseId, address who) private returns (uint256 draw) {
        vmx.deal(who, 1 ether);
        vm.prank(who);
        court.requestPanel{value: 0.01 ether}(caseId);
        draw = pool.drawCount() - 1;
    }

    function _seatPanel(uint256 draw, uint256[3] memory index) private {
        _yes(_word(draw, _wordFor(index, pool.liveSeats())), "callback");
        _process();
        _status(draw, IReviewerPool.Status.Found);
    }

    /// @dev C-1: somebody gets in first with 0 ETH, the honest challenger still buys the panel.
    function test_bountyGoesToWhoeverPaidForThePanel() public {
        uint256 caseId = _challengeFree(id, escrow, FRONT);
        _seatPanel(_ask(caseId, CALLER), [uint256(1), 2, 3]);
        _judge(caseId, [2, 2, 2]);
        _eq(pool.credit(CALLER), 40e6, "caller gets the bounty");
        _eq(pool.credit(FRONT), 75e6, "challenger gets the bond only");
        _balanced();
    }

    /// @dev The trap: a caller with a seat would be drawn and earn 40 for voting to overturn.
    function test_callerIsNeverDrawnForThatCase() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        address caller = reviewers[4];
        uint256 draw = _ask(caseId, caller);
        _seatPanel(draw, [uint256(4), 1, 2]);
        address[3] memory jurors = _jurors(caseId);
        for (uint256 i = 0; i < 3; ++i) {
            _yes(jurors[i] != caller, "the caller sits on the panel");
        }
        _yes(jurors[0] == reviewers[1] && jurors[1] == reviewers[2], "the next picks sit instead");
        _yes(court.isExcluded(caseId, caller), "caller excluded");
        _yes(!court.isExcluded(caseId, reviewers[5]), "others are not");
    }

    /// @dev Everything else in the money table stays as it was when somebody else calls the panel.
    function test_callerGetsNothingUnlessOverturned() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        _seatPanel(_ask(caseId, CALLER), [uint256(1), 2, 3]);
        uint8[3][5] memory votes = [[1, 1, 1], [1, 1, 2], [1, 2, 0], [1, 0, 0], [0, 0, 0]];
        uint256 snap = vmx.snapshotState();
        for (uint256 i = 0; i < votes.length; ++i) {
            _judge(caseId, votes[i]);
            _eq(pool.credit(CALLER), 0, "caller");
            _eq(pool.credit(funder), i < 2 ? 0 : 75e6, "challenger");
            _balanced();
            vmx.revertToState(snap);
            snap = vmx.snapshotState();
        }
    }

    function test_callerGetsNothingWhenEveryDrawFails() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        _silence(_ask(caseId, CALLER));
        _skip(3 days);
        court.settle(caseId);
        _eq(pool.credit(CALLER), 0, "caller");
        _eq(pool.credit(funder), 75e6, "challenger");
        _balanced();
    }

    /// @dev The bounty belongs to the draw that worked. The caller of a failed draw is a stranger to the next one.
    function test_theLastCallerReplacesTheOneBefore() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        address first = reviewers[4];
        _silence(_ask(caseId, first));
        address second = reviewers[5];
        uint256 draw = _ask(caseId, second);
        _yes(!court.isExcluded(caseId, first), "the first caller may sit again");
        _yes(court.isExcluded(caseId, second), "the second may not");
        _seatPanel(draw, [uint256(4), 1, 2]);
        _yes(_jurors(caseId)[0] == first, "the first caller sits");
        _judge(caseId, [2, 2, 2]);
        _eq(pool.credit(second), 40e6, "second caller");
        _eq(pool.credit(first), 15e6, "first caller is only a juror");
        _eq(pool.credit(funder), 75e6, "challenger");
        _balanced();
    }

    /// @dev A challenge that pays for its own panel, and then a stranger after its draw failed.
    function test_challengerWhoPaidLosesTheBountyWithTheFailedDraw() public {
        (uint256 caseId, uint256 draw) = _challenge(id, escrow, funder);
        _silence(draw);
        _seatPanel(_ask(caseId, CALLER), [uint256(1), 2, 3]);
        _judge(caseId, [2, 2, 1]);
        _eq(pool.credit(CALLER), 40e6, "caller");
        _eq(pool.credit(funder), 75e6, "challenger");
        _balanced();
    }

    /// @dev The other way round: a stranger paid for the draw that failed, the challenger pays for the next one.
    function test_challengerWhoCallsLaterGetsBoth() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        _silence(_ask(caseId, CALLER));
        _seatPanel(_ask(caseId, funder), [uint256(1), 2, 3]);
        _judge(caseId, [2, 2, 2]);
        _eq(pool.credit(funder), 115e6, "bond and bounty");
        _eq(pool.credit(CALLER), 0, "caller of the failed draw");
        _balanced();
    }

    /// @dev The creator and the reviewer in question may call the panel. Neither could sit on it anyway.
    function test_partiesMayCallThePanel() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        address judged = reviewers[0];
        _seatPanel(_ask(caseId, judged), [uint256(1), 2, 3]);
        _judge(caseId, [2, 2, 2]);
        _eq(pool.credit(judged), 40e6, "the judged reviewer paid for the panel");
        _balanced();
    }

    /// @dev T-3: the Court hands control over with the refund, so the case must be written down before that.
    function test_caseIsWrittenBeforeTheRefund() public {
        uint256 caseId = _challengeFree(id, escrow, funder);
        CuriousCaller caller = new CuriousCaller(court);
        caller.ask{value: 0.01 ether}(caseId);
        _yes(caller.refund() > 0, "refund arrived");
        _eq(caller.drawSeen(), pool.drawCount(), "draw written before the refund");
        _yes(caller.excludedSeen(), "caller written before the refund");
    }
}
