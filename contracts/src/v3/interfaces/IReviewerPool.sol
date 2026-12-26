// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @notice Holds every reviewer deposit, fee and challenge bond, and draws reviewers and jurors at random.
interface IReviewerPool {
    /// @notice Waiting: queued. Found: everyone was picked. Failed: nobody holds a duty because of this draw.
    enum Status {
        Waiting,
        Found,
        Failed
    }

    /// @param owner Never cleared, even after withdrawal, so past reviewers stay excluded.
    /// @param maturesAt The seat can be drawn by requests made at or after this time.
    /// @param position Index in the draw list; type(uint32).max when the seat is not in the list.
    /// @param balance What is left of the 200 that backs reviewing.
    /// @param reserve What is left of the 40 that backs juries.
    /// @param duties Number of unsettled juries the seat sits on.
    /// @param reviewing Whether the seat is the reviewer of an unsettled attempt.
    /// @param exitAt When the owner asked to leave, or 0.
    /// @param freedAt When the seat last finished a review, or 0.
    /// @param cutAt When the seat was first slashed since it was last whole, or 0.
    struct Seat {
        address owner;
        uint64 maturesAt;
        uint32 position;
        uint96 balance;
        uint96 reserve;
        uint32 duties;
        bool reviewing;
        uint64 exitAt;
        uint64 freedAt;
        uint64 cutAt;
    }

    event Staked(address indexed owner, uint256 indexed seat);
    event ToppedUp(uint256 indexed seat, uint256 amount);
    event ExitRequested(uint256 indexed seat);
    event Withdrawn(uint256 indexed seat, uint256 amount);
    event Pruned(uint256 indexed seat);
    event DrawRequested(uint256 indexed draw, uint256 indexed requestId, address module, uint256 tag, uint32 snapshot);
    event WordStored(uint256 indexed draw);
    event DrawResolved(uint256 indexed draw, Status status);
    event Collected(address indexed module, address indexed from, uint256 amount);
    event Burned(address indexed module, uint256 amount);
    event Slashed(uint256 indexed seat, uint256 amount);
    event Released(uint256 indexed seat, address indexed module);
    event Credited(address indexed to, uint256 amount);
    event Claimed(address indexed to, uint256 amount);

    /// @notice The wallet already owns a seat that has not asked to leave.
    error AlreadySeated();
    /// @notice The token moved a different amount than asked.
    error Inexact();
    error NotSeatOwner();
    /// @notice The seat is reviewing or sits on an unsettled jury.
    error SeatBusy();
    /// @notice The seat already asked to leave.
    error Exiting();
    error NotExiting();
    /// @notice The last stake or top-up of the seat is less than 7 days old.
    error TooEarly();
    /// @notice A draw that may still pick the seat has not been processed. For prune, any waiting draw counts.
    error Pending();
    error NothingToDo();
    /// @notice The caller, or the receiver of slashed funds, is not the module this function is for.
    error OnlyModule();
    /// @notice The ETH sent does not cover the current VRF price.
    error Underpaid();
    /// @notice The payer refused the unused ETH.
    error RefundFailed();

    /// @notice Deposit 240 mUSDC for one seat. The seat can be drawn, and withdrawn, after 7 days.
    function stake() external returns (uint256 seatId);

    /// @notice Refill a slashed seat. It can be drawn again, and withdrawn, after 7 days.
    function topUp(uint256 seatId) external;

    /// @notice Leave the group. Draws requested up to and including this second can still pick the seat.
    function requestExit(uint256 seatId) external;

    /// @notice Take the remaining deposit back after requestExit, once no duty and no draw that may pick the seat is open
    /// and 7 days have passed since the last stake or top-up.
    function withdrawSeat(uint256 seatId) external;

    /// @notice Remove a leaving or slashed seat from the draw list. Moves no money and ends no duty.
    function prune(uint256 seatId) external;

    /// @notice Withdraw everything credited to the caller.
    function claim() external;

    /// @notice Work through waiting draws in request order. Anyone may call; the caller cannot affect who is drawn.
    /// @param maxTries Most steps to take, a step being one pick attempt or closing one dead draw.
    function processDraws(uint256 maxTries) external;

    /// @notice Queue a draw and buy one random word with the ETH sent. Modules only.
    /// @param tag The module's own reference, passed back to isExcluded.
    /// @param count How many different wallets to draw.
    /// @param payer Receives the unused ETH, as the very last step.
    function requestDraw(uint256 tag, uint8 count, address payer) external payable returns (uint256 draw);

    /// @notice Pull `amount` from `from` into the calling module's funds. Modules only.
    /// @dev A module must only pass the account that is calling it: leftover approvals of others are in reach.
    function collect(address from, uint256 amount) external;

    /// @notice Move `amount` of the calling module's funds to the claimable credit of `to`. Modules only.
    function pay(address to, uint256 amount) external;

    /// @notice Send `amount` of the calling module's funds to 0x…dEaD. Modules only.
    function burn(uint256 amount) external;

    /// @notice Take `amount` from the reviewing deposit of a seat that is reviewing. Coordinator only.
    /// @param to The module whose funds receive it.
    function slashReview(uint256 seatId, uint96 amount, address to) external;

    /// @notice Take up to `amount` from the jury reserve of a seat with an open duty. Court only.
    /// @return taken What was really taken: the reserve may hold less.
    function slashJuror(uint256 seatId, uint96 amount) external returns (uint96 taken);

    /// @notice End one duty of a seat: the review for the Coordinator, one jury for the Court.
    function release(uint256 seatId) external;

    /// @return status Waiting, Found or Failed.
    /// @return resolvedAt When the draw became Found or Failed, or 0.
    /// @return seats Seats picked so far; empty when Failed.
    function drawResult(uint256 draw) external view returns (Status status, uint64 resolvedAt, uint32[] memory seats);

    /// @notice Price of one draw at a given gas price. The real price follows tx.gasprice, so send some extra.
    function requestPrice(uint256 gasPriceWei) external view returns (uint256);

    function seat(uint256 id) external view returns (Seat memory);
    function seatOwner(uint256 id) external view returns (address);

    /// @notice The seat of `wallet` that has not asked to leave, if any.
    function activeSeat(address wallet) external view returns (bool found, uint256 id);

    /// @notice Number of wallets with a seat that has not asked to leave.
    function walletCount() external view returns (uint256);

    /// @notice Length of the draw list, including seats that are immature, leaving or slashed.
    function liveSeats() external view returns (uint256);

    /// @notice The oldest draw that is still waiting; equal to drawCount when none is.
    function head() external view returns (uint256);
    function drawCount() external view returns (uint256);
    function funds(address module) external view returns (uint256);
    function credit(address wallet) external view returns (uint256);

    function TOKEN() external view returns (IERC20);
    function COORDINATOR() external view returns (address);
    function COURT() external view returns (address);
    function SEAT() external view returns (uint96);
    function RESERVE() external view returns (uint96);
    function MATURITY() external view returns (uint64);
    function VRF_TIMEOUT() external view returns (uint64);
    function DRAW_EXPIRY() external view returns (uint64);
    function CALLBACK_GAS() external view returns (uint32);
    function CONFIRMATIONS() external view returns (uint16);
    function MAX_TRIES() external view returns (uint16);
}
