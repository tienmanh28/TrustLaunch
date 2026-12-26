// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {IConsumer, MockWrapper} from "../base/MockWrapper.sol";
import {Log} from "../base/V3Base.sol";
import {Reenterer} from "./OddTokens.sol";
import {PoolTestBase} from "./PoolTestBase.sol";

/// @notice Buying a random word and receiving it (spec 2.3 and the rows requestDraw and rawFulfillRandomWords of 5.1).
contract PoolRandomnessTest is PoolTestBase {
    /// @dev Draw 0 is requested here and not in the tests, so the callback meets cold storage like on a real chain.
    function setUp() public {
        _setUpPool();
        _seats(4);
        _skip(7 days);
        _draw(coord, TAG, 1);
    }

    function _raw(address from, uint256 id, uint256[] memory words) private returns (bool ok, bytes memory answer) {
        vm.prank(from);
        (ok, answer) = address(pool).call{gas: 300_000}(abi.encodeCall(IConsumer.rawFulfillRandomWords, (id, words)));
    }

    // ---------------------------------------------------------------- requestDraw

    function test_requestDraw() public {
        vmx.expectEmit(address(pool));
        emit IReviewerPool.DrawRequested(1, 2, jury, 99, 4);
        vm.prank(jury);
        assertEq(pool.requestDraw{value: 1 ether}(99, 3, payer), 1);
        assertEq(pool.drawCount(), 2);
        assertEq(pool.head(), 0);
        _assertWaiting(1);
        // The wrapper keeps the price, the payer gets the rest, and the pool never holds ETH.
        assertEq(address(wrapper).balance, 2 * PRICE);
        assertEq(payer.balance, 1 ether - PRICE);
        assertEq(address(pool).balance, 0);
        assertEq(wrapper.gasLimitOf(2), 300_000);
        assertEq(wrapper.consumerOf(2), address(pool));
        assertEq(wrapper.lastWords(), 1);
        assertEq(wrapper.lastConfirmations(), 10);
        // Native payment, in the encoding of VRFV2PlusClient.
        assertEq(
            keccak256(wrapper.lastExtraArgs()),
            keccak256(abi.encodeWithSelector(bytes4(keccak256("VRF ExtraArgsV1")), true))
        );
        assertEq(pool.requestPrice(1 gwei), PRICE);
    }

    function test_requestDraw_price() public {
        vm.prank(coord);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        pool.requestDraw{value: PRICE - 1}(TAG, 1, payer);
        vm.prank(coord);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        pool.requestDraw(TAG, 1, payer);
        assertEq(pool.drawCount(), 1);
        vm.prank(coord);
        pool.requestDraw{value: PRICE}(TAG, 1, payer);
        assertEq(payer.balance, 0);
        // The price of this moment counts, not the one of an earlier request.
        wrapper.setGasUnits(1_000_000);
        vm.prank(coord);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        pool.requestDraw{value: 2 * PRICE - 1}(TAG, 1, payer);
    }

    /// @dev What the real wrapper does: a quote for one gas price is too little in a transaction with a higher one.
    function test_requestDraw_priceFollowsTheGasPrice() public {
        uint256 quote = pool.requestPrice(1 gwei);
        (uint256 paidBefore, uint256 backBefore) = (address(wrapper).balance, payer.balance);
        assertEq(pool.requestPrice(3 gwei), 3 * quote);
        vmx.txGasPrice(3 gwei);
        vm.prank(coord);
        vm.expectRevert(IReviewerPool.Underpaid.selector);
        pool.requestDraw{value: 3 * quote - 1}(TAG, 1, payer);
        vm.prank(coord);
        pool.requestDraw{value: 4 * quote}(TAG, 1, payer);
        assertEq(payer.balance - backBefore, quote);
        assertEq(address(wrapper).balance - paidBefore, 3 * quote);
    }

    /// @dev A disabled wrapper does not even quote a price.
    function test_requestPrice_brokenWrapper() public {
        wrapper.setBroken(true);
        vm.expectRevert(MockWrapper.Broken.selector);
        pool.requestPrice(1 gwei);
    }

    function test_requestDraw_brokenWrapperLeavesNoDraw() public {
        wrapper.setBroken(true);
        vm.prank(coord);
        vm.expectRevert(MockWrapper.Broken.selector);
        pool.requestDraw{value: PRICE}(TAG, 1, payer);
        assertEq(pool.drawCount(), 1);
    }

    /// @dev The fake module has no receive function, so it is a payer that refuses.
    function test_requestDraw_payerRefusesTheRest() public {
        address refuses = address(coordMod);
        vm.prank(coord);
        vm.expectRevert(IReviewerPool.RefundFailed.selector);
        pool.requestDraw{value: PRICE + 1}(TAG, 1, refuses);
        assertEq(pool.drawCount(), 1);
        assertEq(address(wrapper).balance, PRICE);
        // Nothing to give back, nothing to refuse.
        vm.prank(coord);
        pool.requestDraw{value: PRICE}(TAG, 1, refuses);
        assertEq(pool.drawCount(), 2);
    }

    /// @dev The refund is the very last step: a payer that looks around during it sees the finished request.
    function test_requestDraw_refundComesLast() public {
        Reenterer nosy = new Reenterer();
        nosy.prepare(address(pool), abi.encodeCall(pool.drawCount, ()));
        vm.prank(jury);
        pool.requestDraw{value: 1 ether}(TAG, 3, address(nosy));
        assertTrue(nosy.succeeded());
        assertEq(abi.decode(nosy.answer(), (uint256)), 2);
        assertEq(address(nosy).balance, 1 ether - PRICE);

        // The word can even arrive during the refund of a later draw, so the request id must be known by then.
        nosy.prepare(address(wrapper), abi.encodeCall(wrapper.fulfill, (3, _wordFor(2, 4))));
        vm.prank(coord);
        pool.requestDraw{value: 1 ether}(TAG, 1, address(nosy));
        assertTrue(abi.decode(nosy.answer(), (bool)));
        _word(0, _wordFor(0, 4));
        _word(1, _wordFor([uint256(0), 1, 2], 4));
        _process();
        _assertFound(2, _ids(2));
    }

    // ---------------------------------------------------------------- the callback

    function test_callback_onlyTheWrapper() public {
        address[3] memory others = [stranger, coord, address(pool)];
        for (uint256 i = 0; i < 3; ++i) {
            (bool ok, bytes memory answer) = _raw(others[i], 1, _ids(5));
            assertTrue(!ok);
            assertRevertReason(
                answer,
                abi.encodeWithSignature("OnlyVRFWrapperCanFulfill(address,address)", others[i], address(wrapper))
            );
        }
    }

    function test_callback_storesTheWordUnder300000Gas() public {
        uint256[] memory words = _ids(_wordFor(3, 4));
        vmx.expectEmit(address(pool));
        emit IReviewerPool.WordStored(0);
        vm.prank(address(wrapper));
        uint256 before = gasleft();
        IConsumer(address(pool)).rawFulfillRandomWords(1, words);
        assertTrue(before - gasleft() < 300_000);
        _process();
        _assertFound(0, _ids(3));
    }

    function test_callback_throughTheWrapper() public {
        assertTrue(_word(0, _wordFor(1, 4)));
        _process();
        _assertFound(0, _ids(1));
    }

    function test_callback_zeroIsAWord() public {
        assertTrue(_word(0, 0));
        _word(0, _wordFor((_pickAt(0, 0, 4) + 1) % 4, 4));
        _process();
        _assertFound(0, _ids(_pickAt(0, 0, 4)));
    }

    /// @dev Calls that must change nothing and must not fail either.
    function test_callback_ignoresWhatItDoesNotKnow() public {
        vmx.recordLogs();
        uint256[3] memory unknown = [uint256(0), 2, type(uint256).max];
        for (uint256 i = 0; i < 3; ++i) {
            (bool ok,) = _raw(address(wrapper), unknown[i], _ids(5));
            assertTrue(ok);
        }
        (bool okEmpty,) = _raw(address(wrapper), 1, new uint256[](0));
        assertTrue(okEmpty);
        Log[] memory logs = vmx.getRecordedLogs();
        assertEq(logs.length, 0);
        // Still no word: the draw only waits.
        _fails(stranger, abi.encodeCall(pool.processDraws, (256)), IReviewerPool.NothingToDo.selector);
        assertTrue(_word(0, _wordFor(2, 4)));
        _process();
        _assertFound(0, _ids(2));
    }

    function test_callback_secondWord() public {
        assertTrue(_word(0, _wordFor(1, 4)));
        vmx.recordLogs();
        assertTrue(_word(0, _wordFor(2, 4)));
        assertEq(vmx.getRecordedLogs().length, 0);
        _process();
        _assertFound(0, _ids(1));
        // Nor does a word change a finished draw.
        assertTrue(_word(0, _wordFor(2, 4)));
        _assertFound(0, _ids(1));
    }

    function test_callback_atTheLimit() public {
        _skip(1 days);
        _word(0, _wordFor(1, 4));
        _process();
        _assertFound(0, _ids(1));
    }

    function test_callback_oneSecondLate() public {
        _skip(1 days + 1);
        vmx.recordLogs();
        assertTrue(_word(0, _wordFor(1, 4)));
        assertEq(vmx.getRecordedLogs().length, 0);
        _process();
        _assertFailed(0);
    }

    /// @dev Words can arrive in any order; the draws are still worked through in request order.
    function test_callback_outOfOrder() public {
        _draw(coord, TAG, 1);
        _word(1, _wordFor(0, 4));
        _fails(stranger, abi.encodeCall(pool.processDraws, (256)), IReviewerPool.NothingToDo.selector);
        _word(0, _wordFor(3, 4));
        _process();
        _assertFound(0, _ids(3));
        _assertFound(1, _ids(0));
    }
}
