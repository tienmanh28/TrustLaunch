// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {VRFV2PlusWrapperConsumerBase} from "@chainlink/contracts/src/v0.8/vrf/dev/VRFV2PlusWrapperConsumerBase.sol";
import {VRFV2PlusClient} from "@chainlink/contracts/src/v0.8/vrf/dev/libraries/VRFV2PlusClient.sol";
import {IDrawModule} from "./interfaces/IDrawModule.sol";
import {IReviewerPool} from "./interfaces/IReviewerPool.sol";

/// @title ReviewerPool
/// @notice Holds reviewer deposits, review budgets, challenge bonds and earned fees, and draws reviewers and
/// jurors with Chainlink VRF. It has no owner, admin or pause.
/// @dev Three separate ledgers share the token balance: seats (balance + reserve), `funds` of the two modules,
/// and `credit` of wallets. The token balance is never less than their sum.
/// The Pool never calls a module back when a draw is done. A module reverting there would block the queue of
/// every other project, so modules read drawResult instead.
contract ReviewerPool is IReviewerPool, VRFV2PlusWrapperConsumerBase, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @dev One draw. `word` only counts when `wordAt` is set, because zero is a valid random word.
    struct Draw {
        address module;
        uint64 requestedAt;
        uint32 snapshot;
        uint64 wordAt;
        uint64 resolvedAt;
        uint16 tries;
        uint8 count;
        Status status;
        uint256 tag;
        uint256 word;
        uint32[] picked;
    }

    uint96 public constant SEAT = 200e6;
    uint96 public constant RESERVE = 40e6;
    uint64 public constant MATURITY = 7 days;
    uint64 public constant VRF_TIMEOUT = 1 days;
    uint64 public constant DRAW_EXPIRY = 3 days;
    uint32 public constant CALLBACK_GAS = 300_000;
    uint16 public constant CONFIRMATIONS = 10;
    uint16 public constant MAX_TRIES = 256;

    address private constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    /// @dev Zero cannot mean "not in the list" because it is a real index.
    uint32 private constant NOT_LISTED = type(uint32).max;

    IERC20 public immutable TOKEN;
    address public immutable COORDINATOR;
    address public immutable COURT;

    uint256 public head;
    uint256 public walletCount;
    mapping(address module => uint256) public funds;
    mapping(address wallet => uint256) public credit;

    uint32 private _seatCount;
    uint32[] private _listed;
    Draw[] private _draws;
    mapping(uint256 seatId => Seat) private _seats;
    mapping(address wallet => uint256) private _activeSeatPlusOne;
    mapping(uint256 requestId => uint256) private _drawPlusOneOfRequest;

    modifier onlyModule() {
        if (msg.sender != COORDINATOR && msg.sender != COURT) revert OnlyModule();
        _;
    }

    constructor(IERC20 token, address wrapper, address coordinator, address court)
        VRFV2PlusWrapperConsumerBase(wrapper)
    {
        TOKEN = token;
        COORDINATOR = coordinator;
        COURT = court;
    }

    // ------------------------------------------------------------------------------------------------ seats

    /// @inheritdoc IReviewerPool
    function stake() external nonReentrant returns (uint256 seatId) {
        if (_activeSeatPlusOne[msg.sender] != 0) revert AlreadySeated();

        seatId = _seatCount++;
        Seat storage s = _seats[seatId];
        s.owner = msg.sender;
        s.balance = SEAT;
        s.reserve = RESERVE;
        s.maturesAt = _now() + MATURITY;
        _list(seatId);
        _activeSeatPlusOne[msg.sender] = seatId + 1;
        ++walletCount;

        emit Staked(msg.sender, seatId);
        _pull(msg.sender, uint256(SEAT) + RESERVE);
    }

    /// @inheritdoc IReviewerPool
    function topUp(uint256 seatId) external nonReentrant {
        Seat storage s = _ownSeat(seatId);
        if (s.exitAt != 0) revert Exiting();
        if (_isBusy(s)) revert SeatBusy();
        uint256 missing = uint256(SEAT) + RESERVE - s.balance - s.reserve;
        if (missing == 0) revert NothingToDo();
        // Draws up to cutAt may still pick this seat. Refilling first would push maturesAt past them and take
        // the seat out, which would let its owner dodge a duty after seeing the random word.
        if (_hasWaitingDrawUpTo(s.cutAt)) revert Pending();

        s.balance = SEAT;
        s.reserve = RESERVE;
        s.cutAt = 0;
        s.maturesAt = _now() + MATURITY;
        if (s.position == NOT_LISTED) _list(seatId);

        emit ToppedUp(seatId, missing);
        _pull(msg.sender, missing);
    }

    /// @inheritdoc IReviewerPool
    function requestExit(uint256 seatId) external {
        Seat storage s = _ownSeat(seatId);
        if (s.exitAt != 0) revert Exiting();

        s.exitAt = _now();
        // Freed now, not at withdrawal: the new seat needs 7 days to mature, so the two are never both drawable.
        _activeSeatPlusOne[msg.sender] = 0;
        --walletCount;
        emit ExitRequested(seatId);
    }

    /// @inheritdoc IReviewerPool
    function withdrawSeat(uint256 seatId) external nonReentrant {
        Seat storage s = _ownSeat(seatId);
        if (s.exitAt == 0) revert NotExiting();
        // Otherwise the same deposit could fill the draw list with one empty seat after another within minutes.
        if (_now() < s.maturesAt) revert TooEarly();
        if (_isBusy(s)) revert SeatBusy();
        if (_hasWaitingDrawUpTo(s.exitAt)) revert Pending();
        uint256 amount = uint256(s.balance) + s.reserve;
        if (amount == 0) revert NothingToDo();

        // The owner stays on record: reviewerOf must keep excluding this wallet if it comes back with a new seat.
        s.balance = 0;
        s.reserve = 0;
        if (s.position != NOT_LISTED && _queueIsEmpty()) _unlist(seatId);

        emit Withdrawn(seatId, amount);
        TOKEN.safeTransfer(msg.sender, amount);
    }

    /// @inheritdoc IReviewerPool
    function prune(uint256 seatId) external {
        Seat storage s = _seats[seatId];
        bool undrawable = s.exitAt != 0 || s.cutAt != 0;
        if (!undrawable || s.position == NOT_LISTED) revert NothingToDo();
        // Removing an entry moves another one, which would change what a waiting draw's random word points at.
        if (!_queueIsEmpty()) revert Pending();

        _unlist(seatId);
        emit Pruned(seatId);
    }

    /// @inheritdoc IReviewerPool
    function claim() external nonReentrant {
        uint256 amount = credit[msg.sender];
        if (amount == 0) revert NothingToDo();

        credit[msg.sender] = 0;
        emit Claimed(msg.sender, amount);
        TOKEN.safeTransfer(msg.sender, amount);
    }

    // ------------------------------------------------------------------------------------------------ draws

    /// @inheritdoc IReviewerPool
    function requestDraw(uint256 tag, uint8 count, address payer) external payable onlyModule returns (uint256 draw) {
        // Checked against msg.value so that ETH forced into the Pool can never pay for a request.
        if (msg.value < i_vrfV2PlusWrapper.calculateRequestPriceNative(CALLBACK_GAS, 1)) revert Underpaid();

        uint32 snapshot = SafeCast.toUint32(_listed.length);
        draw = _draws.length;
        Draw storage d = _draws.push();
        d.module = msg.sender;
        d.tag = tag;
        d.count = count;
        d.requestedAt = _now();
        d.snapshot = snapshot;

        (uint256 requestId, uint256 paid) = requestRandomnessPayInNative(
            CALLBACK_GAS,
            CONFIRMATIONS,
            1,
            VRFV2PlusClient._argsToBytes(VRFV2PlusClient.ExtraArgsV1({nativePayment: true}))
        );
        _drawPlusOneOfRequest[requestId] = draw + 1;
        emit DrawRequested(draw, requestId, msg.sender, tag, snapshot);

        // Last step on purpose: the payer gets control here, so nothing may be left half done.
        _returnEth(payer, msg.value - paid);
    }

    /// @inheritdoc IReviewerPool
    function processDraws(uint256 maxTries) external nonReentrant {
        uint256 left = maxTries;
        while (left != 0 && _step()) --left;
        if (left == maxTries) revert NothingToDo();
    }

    /// @dev Called by the VRF wrapper through rawFulfillRandomWords. It must never revert and must not call out:
    /// Chainlink does not retry, so a revert here would lose the word. Picking happens later, in processDraws.
    /// Late words are dropped so that nobody can hold a word back, look at it, and release it when it suits.
    function fulfillRandomWords(uint256 requestId, uint256[] memory words) internal override {
        uint256 drawPlusOne = _drawPlusOneOfRequest[requestId];
        if (drawPlusOne == 0 || words.length == 0) return;
        Draw storage d = _draws[drawPlusOne - 1];
        if (d.wordAt != 0 || block.timestamp > d.requestedAt + VRF_TIMEOUT) return;

        d.word = words[0];
        d.wordAt = _now();
        emit WordStored(drawPlusOne - 1);
    }

    // ------------------------------------------------------------------------------------------ module money

    /// @inheritdoc IReviewerPool
    function collect(address from, uint256 amount) external onlyModule {
        funds[msg.sender] += amount;
        emit Collected(msg.sender, from, amount);
        _pull(from, amount);
    }

    /// @inheritdoc IReviewerPool
    function pay(address to, uint256 amount) external onlyModule {
        funds[msg.sender] -= amount;
        credit[to] += amount;
        emit Credited(to, amount);
    }

    /// @inheritdoc IReviewerPool
    function burn(uint256 amount) external onlyModule {
        funds[msg.sender] -= amount;
        emit Burned(msg.sender, amount);
        TOKEN.safeTransfer(BURN_ADDRESS, amount);
    }

    /// @inheritdoc IReviewerPool
    function slashReview(uint256 seatId, uint96 amount, address to) external {
        if (msg.sender != COORDINATOR) revert OnlyModule();
        // Funds of any other address could never be paid out again.
        if (to != COORDINATOR && to != COURT) revert OnlyModule();
        Seat storage s = _seats[seatId];
        if (!s.reviewing) revert NothingToDo();

        s.balance -= amount;
        funds[to] += amount;
        _markCut(s);
        emit Slashed(seatId, amount);
    }

    /// @inheritdoc IReviewerPool
    function slashJuror(uint256 seatId, uint96 amount) external returns (uint96 taken) {
        if (msg.sender != COURT) revert OnlyModule();
        Seat storage s = _seats[seatId];
        if (s.duties == 0) revert NothingToDo();

        // Only the reserve: the other 200 may be backing a review that is still open.
        taken = amount < s.reserve ? amount : s.reserve;
        if (taken == 0) return 0;
        s.reserve -= taken;
        funds[COURT] += taken;
        _markCut(s);
        emit Slashed(seatId, taken);
    }

    /// @inheritdoc IReviewerPool
    function release(uint256 seatId) external onlyModule {
        Seat storage s = _seats[seatId];
        if (msg.sender == COORDINATOR) {
            if (!s.reviewing) revert NothingToDo();
            s.reviewing = false;
            s.freedAt = _now();
        } else {
            if (s.duties == 0) revert NothingToDo();
            --s.duties;
        }
        emit Released(seatId, msg.sender);
    }

    // ------------------------------------------------------------------------------------------------ views

    /// @inheritdoc IReviewerPool
    function drawResult(uint256 draw) external view returns (Status status, uint64 resolvedAt, uint32[] memory seats) {
        Draw storage d = _draws[draw];
        return (d.status, d.resolvedAt, d.picked);
    }

    /// @inheritdoc IReviewerPool
    function requestPrice(uint256 gasPriceWei) external view returns (uint256) {
        return i_vrfV2PlusWrapper.estimateRequestPriceNative(CALLBACK_GAS, 1, gasPriceWei);
    }

    /// @inheritdoc IReviewerPool
    function seat(uint256 id) external view returns (Seat memory) {
        return _seats[id];
    }

    /// @inheritdoc IReviewerPool
    function seatOwner(uint256 id) external view returns (address) {
        return _seats[id].owner;
    }

    /// @inheritdoc IReviewerPool
    function activeSeat(address wallet) external view returns (bool found, uint256 id) {
        uint256 plusOne = _activeSeatPlusOne[wallet];
        return plusOne == 0 ? (false, 0) : (true, plusOne - 1);
    }

    /// @inheritdoc IReviewerPool
    function liveSeats() external view returns (uint256) {
        return _listed.length;
    }

    /// @inheritdoc IReviewerPool
    function drawCount() external view returns (uint256) {
        return _draws.length;
    }

    // --------------------------------------------------------------------------------------- draw internals

    /// @dev Take one step on the oldest waiting draw. False when there is none or its random word may still come.
    function _step() private returns (bool) {
        if (_queueIsEmpty()) return false;
        Draw storage d = _draws[head];

        // An empty list must be caught here: a remainder by zero would revert and block the queue for good.
        if (d.snapshot == 0 || block.timestamp > d.requestedAt + DRAW_EXPIRY) {
            _fail(d);
            return true;
        }
        if (d.wordAt == 0) {
            if (block.timestamp <= d.requestedAt + VRF_TIMEOUT) return false;
            _fail(d);
            return true;
        }
        _tryNextSeat(d);
        return true;
    }

    function _tryNextSeat(Draw storage d) private {
        uint256 index = uint256(keccak256(abi.encode(d.word, d.tries))) % d.snapshot;
        uint32 seatId = _listed[index];
        ++d.tries;

        if (_isEligible(d, _seats[seatId])) {
            // Skipping to the next free seat would reward locking up honest seats with fake projects.
            if (d.module == COORDINATOR && _isTakenForReview(d, _seats[seatId])) {
                _fail(d);
                return;
            }
            _take(d, seatId);
            if (d.picked.length == d.count) {
                _resolve(d, Status.Found);
                return;
            }
        }
        if (d.tries == MAX_TRIES) _fail(d);
    }

    /// @dev Everything is judged as of the request, so nothing done after the word is known changes the outcome.
    function _isEligible(Draw storage d, Seat storage s) private view returns (bool) {
        uint64 at = d.requestedAt;
        if (s.maturesAt > at) return false;
        if (s.exitAt != 0 && s.exitAt < at) return false;
        if (s.cutAt != 0 && s.cutAt < at) return false;
        address owner = s.owner;
        for (uint256 i; i < d.picked.length; ++i) {
            if (_seats[d.picked[i]].owner == owner) return false;
        }
        return !IDrawModule(d.module).isExcluded(d.tag, owner);
    }

    /// @dev A seat freed after the request still counts as taken, or whoever calls settle would pick the outcome.
    function _isTakenForReview(Draw storage d, Seat storage s) private view returns (bool) {
        return s.reviewing || s.freedAt >= d.requestedAt;
    }

    function _take(Draw storage d, uint32 seatId) private {
        d.picked.push(seatId);
        if (d.module == COORDINATOR) _seats[seatId].reviewing = true;
        else ++_seats[seatId].duties;
    }

    /// @dev Only a jury draw can hold seats here: a reviewer draw is complete with its first seat.
    function _fail(Draw storage d) private {
        for (uint256 i; i < d.picked.length; ++i) {
            --_seats[d.picked[i]].duties;
        }
        delete d.picked;
        _resolve(d, Status.Failed);
    }

    function _resolve(Draw storage d, Status status) private {
        d.status = status;
        d.resolvedAt = _now();
        emit DrawResolved(head, status);
        ++head;
    }

    // ------------------------------------------------------------------------------------------ small helpers

    function _ownSeat(uint256 seatId) private view returns (Seat storage s) {
        s = _seats[seatId];
        if (s.owner != msg.sender) revert NotSeatOwner();
    }

    function _isBusy(Seat storage s) private view returns (bool) {
        return s.reviewing || s.duties != 0;
    }

    function _queueIsEmpty() private view returns (bool) {
        return head == _draws.length;
    }

    /// @dev Request times never decrease along the queue, so the oldest waiting draw answers for all of them.
    function _hasWaitingDrawUpTo(uint64 time) private view returns (bool) {
        return !_queueIsEmpty() && _draws[head].requestedAt <= time;
    }

    function _markCut(Seat storage s) private {
        if (s.cutAt == 0) s.cutAt = _now();
    }

    function _list(uint256 seatId) private {
        _seats[seatId].position = SafeCast.toUint32(_listed.length);
        _listed.push(SafeCast.toUint32(seatId));
    }

    function _unlist(uint256 seatId) private {
        uint32 position = _seats[seatId].position;
        uint32 last = _listed[_listed.length - 1];
        _listed[position] = last;
        _seats[last].position = position;
        _listed.pop();
        // After the move, so that it also holds when the seat itself was the last one.
        _seats[seatId].position = NOT_LISTED;
    }

    function _pull(address from, uint256 amount) private {
        uint256 before = TOKEN.balanceOf(address(this));
        TOKEN.safeTransferFrom(from, address(this), amount);
        if (TOKEN.balanceOf(address(this)) != before + amount) revert Inexact();
    }

    function _returnEth(address to, uint256 amount) private {
        if (amount == 0) return;
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert RefundFailed();
    }

    function _now() private view returns (uint64) {
        return uint64(block.timestamp);
    }
}
