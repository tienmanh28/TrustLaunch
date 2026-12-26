// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {ReviewerPool} from "../../../src/v3/ReviewerPool.sol";
import {IDrawModule} from "../../../src/v3/interfaces/IDrawModule.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {MockWrapper} from "../base/MockWrapper.sol";
import {V3Base} from "../base/V3Base.sol";

/// @notice Answers isExcluded from a table that the test fills. The test speaks for it with vm.prank.
contract FakeModule is IDrawModule {
    mapping(uint256 tag => mapping(address wallet => bool)) public isExcluded;

    function exclude(uint256 tag, address wallet, bool value) external {
        isExcluded[tag][wallet] = value;
    }
}

/// @notice A pool whose two modules are controlled by the test, and a second picker written from spec 2.2 and 5.1.
abstract contract PoolTestBase is V3Base {
    uint256 internal constant START = 1_800_000_000;
    uint256 internal constant PRICE = 0.0005 ether;
    uint32 internal constant GONE = type(uint32).max;
    uint256 internal constant TAG = 7;

    FakeModule internal coordMod;
    FakeModule internal courtMod;
    address internal coord;
    address internal jury;
    address internal payer = address(0xFA11E2);

    function _setUpPool() internal {
        vm.warp(START);
        token = new MockUSDC(1_000_000_000 * UNIT);
        _setUpModules(IERC20(address(token)));
    }

    function _setUpModules(IERC20 asset) internal {
        wrapper = new MockWrapper();
        coordMod = new FakeModule();
        courtMod = new FakeModule();
        (coord, jury) = (address(coordMod), address(courtMod));
        pool = new ReviewerPool(asset, address(wrapper), coord, jury);
        vmx.deal(coord, 100 ether);
        vmx.deal(jury, 100 ether);
    }

    // ---------------------------------------------------------------- steps

    function _draw(address module, uint256 tag, uint8 count) internal returns (uint256) {
        vm.prank(module);
        return pool.requestDraw{value: PRICE}(tag, count, payer);
    }

    /// @dev One Coordinator draw that picks live[index], start to end. The seat is reviewing afterwards.
    function _makeReviewing(uint256 index) internal {
        uint256 draw = _draw(coord, TAG, 1);
        _word(draw, _wordFor(index, pool.liveSeats()));
        _process();
        _assertFound(draw, _ids(index));
    }

    /// @dev One Court draw for a single juror. The seat has one duty more afterwards.
    function _makeJuror(uint256 index) internal {
        uint256 draw = _draw(jury, TAG, 1);
        _word(draw, _wordFor(index, pool.liveSeats()));
        _process();
        _assertFound(draw, _ids(index));
    }

    function _releaseAs(address module, uint256 id) internal {
        vm.prank(module);
        pool.release(id);
    }

    function _slashReview(uint256 id, uint96 amount) internal {
        vm.prank(coord);
        pool.slashReview(id, amount, coord);
    }

    function _slashJuror(uint256 id, uint96 amount) internal returns (uint96) {
        vm.prank(jury);
        return pool.slashJuror(id, amount);
    }

    function _exit(uint256 id) internal {
        address who = pool.seatOwner(id);
        vm.prank(who);
        pool.requestExit(id);
    }

    function _withdraw(uint256 id) internal {
        address who = pool.seatOwner(id);
        vm.prank(who);
        pool.withdrawSeat(id);
    }

    function _topUp(uint256 id) internal {
        address who = pool.seatOwner(id);
        _give(who, 240e6);
        vm.prank(who);
        pool.topUp(id);
    }

    /// @dev The call must fail with this error. It is the caller's job to check that nothing changed.
    function _fails(address who, bytes memory data, bytes4 expected) internal {
        vm.prank(who);
        (bool ok, bytes memory answer) = address(pool).call(data);
        require(!ok, "call should have failed");
        assertRevertReason(answer, abi.encodeWithSelector(expected));
    }

    // ---------------------------------------------------------------- words

    /// @dev uint256(keccak256(abi.encode(word, i))) % snapshot. Hashed in scratch space because the searches below
    /// try many words, and abi.encode would leave each attempt in memory until the test runs out of it.
    function _pickAt(uint256 word, uint256 i, uint256 snapshot) internal pure returns (uint256 place) {
        assembly ("memory-safe") {
            mstore(0, word)
            mstore(32, i)
            place := mod(keccak256(0, 64), snapshot)
        }
    }

    /// @dev A word whose first picks are exactly this list of places.
    function _wordForList(uint256[] memory index, uint256 snapshot) internal pure returns (uint256 word) {
        while (true) {
            uint256 i;
            while (i < index.length && _pickAt(word, i, snapshot) == index[i]) ++i;
            if (i == index.length) return word;
            ++word;
        }
    }

    function _ids(uint256 a) internal pure returns (uint256[] memory list) {
        list = new uint256[](1);
        list[0] = a;
    }

    function _ids(uint256 a, uint256 b) internal pure returns (uint256[] memory list) {
        list = new uint256[](2);
        (list[0], list[1]) = (a, b);
    }

    function _ids(uint256 a, uint256 b, uint256 c) internal pure returns (uint256[] memory list) {
        list = new uint256[](3);
        (list[0], list[1], list[2]) = (a, b, c);
    }

    function _ids(uint256 a, uint256 b, uint256 c, uint256 d) internal pure returns (uint256[] memory list) {
        list = new uint256[](4);
        (list[0], list[1], list[2], list[3]) = (a, b, c, d);
    }

    // ---------------------------------------------------------------- checks

    function _assertDraw(uint256 draw, IReviewerPool.Status status, uint256 resolvedAt, uint256[] memory ids)
        internal
        view
    {
        (IReviewerPool.Status gotStatus, uint64 gotAt, uint32[] memory seats) = pool.drawResult(draw);
        assertEq(uint256(gotStatus), uint256(status));
        assertEq(gotAt, resolvedAt);
        assertEq(seats.length, ids.length);
        for (uint256 i = 0; i < ids.length; ++i) {
            assertEq(seats[i], ids[i]);
        }
    }

    /// @dev Resolved in this very second.
    function _assertFound(uint256 draw, uint256[] memory ids) internal view {
        _assertDraw(draw, IReviewerPool.Status.Found, _now(), ids);
    }

    function _assertFailed(uint256 draw) internal view {
        _assertDraw(draw, IReviewerPool.Status.Failed, _now(), new uint256[](0));
    }

    function _assertWaiting(uint256 draw) internal view {
        _assertDraw(draw, IReviewerPool.Status.Waiting, 0, new uint256[](0));
    }

    /// @dev Invariant I2 with equality: nobody sent tokens by mistake in these tests.
    function _assertSolvent(uint256 seatCount, address[] memory creditors) internal view {
        uint256 owed = pool.funds(coord) + pool.funds(jury);
        for (uint256 i = 0; i < seatCount; ++i) {
            IReviewerPool.Seat memory s = pool.seat(i);
            owed += uint256(s.balance) + s.reserve;
        }
        for (uint256 i = 0; i < creditors.length; ++i) {
            owed += pool.credit(creditors[i]);
        }
        assertEq(pool.TOKEN().balanceOf(address(pool)), owed);
    }

    // ---------------------------------------------------------------- the second picker

    struct Request {
        address module;
        uint256 tag;
        uint256 count;
        uint256 at;
        uint256 word;
        /// @dev live[0..snapshot) at the request, as read from the positions of the seats.
        uint256[] list;
    }

    /// @dev live as a list of seat ids, rebuilt from the positions. Fails if the positions are not 0..n-1.
    function _live(uint256 seatCount) internal view returns (uint256[] memory list) {
        uint256 length = pool.liveSeats();
        list = new uint256[](length);
        uint256 found;
        for (uint256 id = 0; id < seatCount; ++id) {
            uint32 position = pool.seat(id).position;
            if (position == GONE) continue;
            require(list[position] == 0, "two seats in one place");
            list[position] = id + 1;
            ++found;
        }
        assertEq(found, length);
        for (uint256 i = 0; i < length; ++i) {
            --list[i];
        }
    }

    /// @param seats What every seat looked like at the moment that matters, indexed by seat id.
    /// @return found Whether the draw must end as Found.
    /// @return ids The seats it must pick.
    /// @return tries How many picks it must take.
    function _reference(Request memory r, IReviewerPool.Seat[] memory seats)
        internal
        view
        returns (bool found, uint256[] memory ids, uint256 tries)
    {
        uint256[] memory picked = new uint256[](r.count);
        uint256 got;
        for (uint256 i = 0; i < 256; ++i) {
            uint256 id = r.list[_pickAt(r.word, i, r.list.length)];
            if (!_eligible(r, seats, id, picked, got)) continue;
            IReviewerPool.Seat memory s = seats[id];
            if (r.module == coord && (s.reviewing || s.freedAt >= r.at)) return (false, new uint256[](0), i + 1);
            picked[got++] = id;
            if (got == r.count) return (true, picked, i + 1);
        }
        return (false, new uint256[](0), 256);
    }

    function _eligible(
        Request memory r,
        IReviewerPool.Seat[] memory seats,
        uint256 id,
        uint256[] memory picked,
        uint256 got
    ) private view returns (bool) {
        IReviewerPool.Seat memory s = seats[id];
        if (s.maturesAt > r.at) return false;
        if (s.exitAt != 0 && s.exitAt < r.at) return false;
        if (s.cutAt != 0 && s.cutAt < r.at) return false;
        for (uint256 k = 0; k < got; ++k) {
            if (seats[picked[k]].owner == s.owner) return false;
        }
        return !FakeModule(r.module).isExcluded(r.tag, s.owner);
    }

    function _allSeats(uint256 count) internal view returns (IReviewerPool.Seat[] memory seats) {
        seats = new IReviewerPool.Seat[](count);
        for (uint256 i = 0; i < count; ++i) {
            seats[i] = pool.seat(i);
        }
    }
}
