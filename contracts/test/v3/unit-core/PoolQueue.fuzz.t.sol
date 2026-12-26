// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {PoolTestBase} from "./PoolTestBase.sol";

/// @notice Random orders of joining, leaving and drawing, checked against lists and a picker kept in the test.
contract PoolQueueFuzzTest is PoolTestBase {
    uint256 private seatCount;
    uint256 private dice;

    /// @dev What the test believes about the list: which seats are in it, and which wallets hold a staying seat.
    uint256[] private inList;
    mapping(uint256 id => bool) private leaving;
    mapping(uint256 id => bool) private paidOut;
    uint256 private staying;

    function setUp() public {
        _setUpPool();
    }

    function _roll(uint256 sides) private returns (uint256) {
        dice = uint256(keccak256(abi.encode(dice)));
        return dice % sides;
    }

    function _forget(uint256 id) private {
        for (uint256 i = 0; i < inList.length; ++i) {
            if (inList[i] == id) {
                inList[i] = inList[inList.length - 1];
                inList.pop();
                return;
            }
        }
        revert("not in the list of the test");
    }

    function _listed(uint256 id) private view returns (bool) {
        for (uint256 i = 0; i < inList.length; ++i) {
            if (inList[i] == id) return true;
        }
        return false;
    }

    function _checkList() private view {
        uint256[] memory live = _live(seatCount);
        assertEq(live.length, inList.length);
        for (uint256 id = 0; id < seatCount; ++id) {
            assertEq(pool.seat(id).position != GONE ? 1 : 0, _listed(id) ? 1 : 0);
        }
        assertEq(pool.walletCount(), staying);
    }

    /// @dev Six wallets come and go in any order. An action that the rules forbid must give its error.
    function testFuzz_joinAndLeave(uint256 seed) public {
        dice = seed;
        uint256[6] memory seatOf; // seat number plus one, of the seat that has not asked to leave
        address[6] memory who;
        for (uint256 i = 0; i < 6; ++i) {
            who[i] = address(uint160(0xB0000 + i));
            _give(who[i], 240e6 * 40);
        }
        for (uint256 step = 0; step < 40; ++step) {
            _skip(_roll(2 days));
            uint256 w = _roll(6);
            uint256 action = _roll(5);
            if (action < 2) {
                if (seatOf[w] != 0) {
                    _fails(who[w], abi.encodeCall(pool.stake, ()), IReviewerPool.AlreadySeated.selector);
                } else {
                    vm.prank(who[w]);
                    uint256 id = pool.stake();
                    assertEq(id, seatCount++);
                    // New seats always go to the end; nothing else moves.
                    assertEq(pool.seat(id).position, inList.length);
                    inList.push(id);
                    seatOf[w] = id + 1;
                    ++staying;
                }
            } else if (action == 2) {
                if (seatOf[w] == 0) continue;
                _exit(seatOf[w] - 1);
                leaving[seatOf[w] - 1] = true;
                seatOf[w] = 0;
                --staying;
            } else if (seatCount != 0) {
                uint256 id = _roll(seatCount);
                if (action == 3) {
                    if (leaving[id] && _listed(id)) {
                        pool.prune(id);
                        _forget(id);
                    } else {
                        _fails(stranger, abi.encodeCall(pool.prune, (id)), IReviewerPool.NothingToDo.selector);
                    }
                } else if (!leaving[id]) {
                    _fails(
                        pool.seatOwner(id), abi.encodeCall(pool.withdrawSeat, (id)), IReviewerPool.NotExiting.selector
                    );
                } else if (paidOut[id]) {
                    _fails(
                        pool.seatOwner(id), abi.encodeCall(pool.withdrawSeat, (id)), IReviewerPool.NothingToDo.selector
                    );
                } else if (_now() < pool.seat(id).maturesAt) {
                    _fails(pool.seatOwner(id), abi.encodeCall(pool.withdrawSeat, (id)), IReviewerPool.TooEarly.selector);
                } else {
                    uint256 before = token.balanceOf(pool.seatOwner(id));
                    _withdraw(id);
                    assertEq(token.balanceOf(pool.seatOwner(id)), before + 240e6);
                    paidOut[id] = true;
                    if (_listed(id)) _forget(id);
                }
            }
            _checkList();
        }
        _assertSolvent(seatCount, new address[](0));
    }

    // ---------------------------------------------------------------- draws

    /// @dev Twelve seats in mixed shape: some leaving, cut, immature, excluded, reviewing or freed a moment ago.
    function _mixedSeats() private {
        _seats(10);
        seatCount = 12;
        _skip(8 days);
        for (uint256 i = 0; i < 10; ++i) {
            uint256 shape = _roll(9);
            if (shape == 0) _exit(i);
            if (shape == 1) coordMod.exclude(TAG, reviewers[i], true);
            if (shape == 1 || shape == 2) courtMod.exclude(TAG, reviewers[i], true);
            if (shape == 3 || shape == 4) _makeReviewing(i);
            if (shape == 5) {
                _makeJuror(i);
                _slashJuror(i, uint96(1 + _roll(50e6)));
            }
        }
        _seats(2);
        _skip(_roll(2));
        // Some reviews end in the last second before the requests.
        for (uint256 i = 0; i < 10; ++i) {
            if (pool.seat(i).reviewing && _roll(2) == 0) _releaseAs(coord, i);
        }
        _skip(_roll(2));
    }

    function _request(uint256 count) private returns (Request[] memory requests) {
        requests = new Request[](count);
        uint256 first = pool.drawCount();
        for (uint256 i = 0; i < count; ++i) {
            Request memory r = requests[i];
            bool panel = _roll(2) == 0;
            r.module = panel ? jury : coord;
            r.count = panel ? 3 : 1;
            r.tag = TAG;
            r.at = _now();
            r.list = _live(seatCount);
            assertEq(_draw(r.module, r.tag, uint8(r.count)), first + i);
            _skip(_roll(3));
        }
        for (uint256 i = 0; i < count; ++i) {
            requests[i].word = _roll(type(uint256).max);
            _word(first + i, requests[i].word);
        }
    }

    /// @dev Nothing that seat owners or the Coordinator do after the requests may change who is picked. What the
    /// draws must give is computed before those actions; only reviews that earlier draws of the queue hand out are
    /// added on the way, because the queue is worked through in order.
    function testFuzz_laterActionsChangeNothing(uint256 seed) public {
        dice = seed;
        _mixedSeats();
        uint256 first = pool.drawCount();
        IReviewerPool.Seat[] memory before = _allSeats(seatCount);
        Request[] memory requests = _request(4);
        _skip(_roll(2));

        for (uint256 step = 0; step < 10; ++step) {
            uint256 id = _roll(10);
            IReviewerPool.Seat memory s = pool.seat(id);
            uint256 action = _roll(4);
            if (action == 0 && s.exitAt == 0) _exit(id);
            if (action == 1 && s.reviewing) _releaseAs(coord, id);
            if (action == 2 && s.duties != 0) _slashJuror(id, uint96(_roll(30e6)));
            if (action == 3) _seats(1);
            _skip(_roll(2));
        }
        _process();
        while (pool.head() < pool.drawCount()) {
            _process();
        }

        for (uint256 i = 0; i < requests.length; ++i) {
            (bool found, uint256[] memory ids,) = _reference(requests[i], before);
            if (found) _assertFound(first + i, ids);
            else _assertFailed(first + i);
            if (found && requests[i].module == coord) before[ids[0]].reviewing = true;
        }
    }

    /// @dev One big call and any split into small calls: same picks, same seats, and the same number of steps.
    function testFuzz_splitSteps(uint256 seed) public {
        dice = seed;
        _mixedSeats();
        uint256 first = pool.drawCount();
        IReviewerPool.Seat[] memory seats = _allSeats(seatCount);
        Request[] memory requests = _request(5);
        uint256 steps;
        for (uint256 i = 0; i < 5; ++i) {
            (bool found, uint256[] memory ids, uint256 tries) = _reference(requests[i], seats);
            steps += tries;
            if (found && requests[i].module == coord) seats[ids[0]].reviewing = true;
        }

        uint256 saved = vmx.snapshotState();
        pool.processDraws(steps);
        assertEq(pool.head(), first + 5);
        bytes32 atOnce = _digest(first);
        assertTrue(vmx.revertToState(saved));

        // One step less leaves the last draw open.
        saved = vmx.snapshotState();
        pool.processDraws(steps - 1);
        assertEq(pool.head(), first + 4);
        assertTrue(vmx.revertToState(saved));

        uint256 left = steps;
        while (left != 0) {
            uint256 now_ = 1 + _roll(_roll(4) == 0 ? 200 : 4);
            if (now_ > left) now_ = left;
            assertTrue(pool.head() < first + 5);
            pool.processDraws(now_);
            left -= now_;
        }
        assertEq(pool.head(), first + 5);
        assertEq(_digest(first), atOnce);
    }

    function _digest(uint256 first) private view returns (bytes32 digest) {
        for (uint256 i = first; i < pool.drawCount(); ++i) {
            (IReviewerPool.Status status, uint64 at, uint32[] memory ids) = pool.drawResult(i);
            digest = keccak256(abi.encode(digest, status, at, ids));
        }
        digest = keccak256(abi.encode(digest, _allSeats(seatCount)));
    }
}
