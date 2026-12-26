// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {ReviewBase} from "../unit-review/ReviewBase.sol";

/// @notice Something outside breaks at each step of a project and stays broken. The money must still leave.
/// @dev After the fault nobody asks for a word again. The only help is time and the functions that anyone may call,
/// and at the end each wallet takes out its own money.
contract FaultsTest is ReviewBase {
    uint256 private constant STEPS = 12;

    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _world();
    }

    function _reach(uint256 step) private {
        (id, escrow) = _project(_amounts(500 * UNIT));
        _fund(escrow, funder, 200 * UNIT);
        if (step == 0) return;
        _fund(escrow, funder, 300 * UNIT);
        if (step == 1) return;
        if (step == 2) return _submitFree(id, escrow);
        uint256 draw = _submit(id, escrow);
        if (step == 3) return;
        _word(draw, _wordFor(0, 12));
        if (step == 4) return;
        _process();
        if (step == 5) return;
        _decide(id, escrow, step == 6 ? REJECTED : APPROVED);
        if (step <= 7) return;
        if (step == 8) {
            _challengeFree(id, escrow, funder);
            return;
        }
        (uint256 caseId, uint256 panel) = _challenge(id, escrow, funder);
        if (step == 9) return;
        _word(panel, _wordFor([uint256(1), 2, 3], 12));
        _process();
        if (step == 10) return;
        _vote(caseId, [2, 2, 1]);
    }

    function _break(uint256 fault) private {
        if (fault == 0) {
            wrapper.setBroken(true);
        } else if (fault == 1) {
            wrapper.setGasUnits(1e15); // 1,000,000 ETH at 1 gwei
        } else if (fault == 2) {
            bytes memory reason = abi.encodeWithSignature("Error(string)", "no price");
            vmx.mockCallRevert(
                address(wrapper), abi.encodeWithSelector(wrapper.calculateRequestPriceNative.selector), reason
            );
            vmx.mockCallRevert(
                address(wrapper), abi.encodeWithSelector(wrapper.estimateRequestPriceNative.selector), reason
            );
        } else {
            vmx.etch(address(wrapper), "");
        }
    }

    /// @dev Tries everything that anyone may call. Most calls fail in most rounds; what counts is the end, which is
    /// checked exactly by the callers.
    function _push() private {
        uint256 cases = court.caseCount();
        for (uint256 i = 0; i < cases; ++i) {
            _try(address(court), abi.encodeCall(court.settle, (i)));
        }
        _try(address(pool), abi.encodeCall(pool.processDraws, (256)));
        for (uint256 i = 1; i <= 4; ++i) {
            _try(address(coordinator), abi.encodeCall(coordinator.settle, (id, 0, i)));
        }
        _try(address(escrow), abi.encodeCall(escrow.finalize, ()));
        _try(address(escrow), abi.encodeCall(escrow.expire, ()));
    }

    function _try(address target, bytes memory data) private {
        vm.prank(stranger);
        (bool ok,) = target.call(data);
        if (ok) ++pushed;
    }

    uint256 private pushed;

    function _runOut() private {
        for (uint256 i = 0; i < 25; ++i) {
            _skip(4 days);
            _push();
        }
        _yes(pushed > 0, "something moved");
    }

    function _emptyEscrow() private {
        if (escrow.creatorCredit() > 0) {
            vm.prank(creator);
            escrow.withdraw();
        }
        if (escrow.refundPool() > 0) {
            vm.prank(funder);
            escrow.refund();
        }
        _yes(uint256(escrow.state()) >= uint256(IMilestoneEscrow.ProjectState.Refundable), "project ended");
        _eq(token.balanceOf(address(escrow)), 0, "escrow is empty");
    }

    function _emptyPool() private {
        coordinator.closeBudget(id);
        for (uint256 i = 0; i < 12; ++i) {
            vm.prank(reviewers[i]);
            pool.requestExit(i);
        }
        _skip(1);
        for (uint256 i = 0; i < 12; ++i) {
            vm.prank(reviewers[i]);
            pool.withdrawSeat(i);
            _claim(reviewers[i]);
        }
        _claim(creator);
        _claim(funder);
        _eq(token.balanceOf(address(pool)), 0, "pool is empty");
    }

    function _claim(address who) private {
        if (pool.credit(who) == 0) return;
        vm.prank(who);
        pool.claim();
    }

    function _everyStep(uint256 fault) private {
        uint256 start = vmx.snapshotState();
        for (uint256 step = 0; step < STEPS; ++step) {
            _reach(step);
            _break(fault);
            _runOut();
            _emptyEscrow();
            _emptyPool();
            vmx.clearMockedCalls();
            vmx.revertToState(start);
        }
    }

    function test_wrapperBroken() public {
        _everyStep(0);
    }

    function test_priceRaised() public {
        _everyStep(1);
    }

    function test_priceCannotBeRead() public {
        _everyStep(2);
    }

    function test_wrapperGone() public {
        _everyStep(3);
    }

    /// @dev The faults above are real: paying for a draw fails, while the free way in stays open.
    function test_theFaultsStopDraws() public {
        uint256 start = vmx.snapshotState();
        for (uint256 fault = 0; fault < 4; ++fault) {
            _reach(1);
            _break(fault);
            vm.prank(creator);
            (bool ok,) = address(coordinator).call{value: 1 ether}(
                abi.encodeCall(coordinator.submit, (id, 0, keccak256("e"), "ipfs://e"))
            );
            _yes(!ok, "a draw was paid in spite of the fault");
            _submitFree(id, escrow);
            _stage(escrow, IMilestoneEscrow.Stage.InReview);
            vmx.clearMockedCalls();
            vmx.revertToState(start);
        }
    }

    /// @dev Section 2.6: with Pool, Coordinator, Court and Chainlink all dead, the project money still comes out.
    function test_everythingButTheEscrowDead() public {
        uint256 start = vmx.snapshotState();
        for (uint256 step = 0; step < STEPS; ++step) {
            _reach(step);
            // INVALID: any call to these addresses fails.
            vmx.etch(address(pool), hex"fe");
            vmx.etch(address(coordinator), hex"fe");
            vmx.etch(address(court), hex"fe");
            vmx.etch(address(registry), hex"fe");
            vmx.etch(address(wrapper), hex"fe");
            for (uint256 i = 0; i < 25; ++i) {
                _skip(4 days);
                _try(address(escrow), abi.encodeCall(escrow.finalize, ()));
                _try(address(escrow), abi.encodeCall(escrow.expire, ()));
            }
            _emptyEscrow();
            vmx.revertToState(start);
        }
    }
}
