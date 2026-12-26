// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {TestBase} from "../../TestBase.sol";
import {Handler} from "./Handler.sol";

interface VmMeter {
    function pauseGasMetering() external;
    function resumeGasMetering() external;
    function toString(uint256 value) external pure returns (string memory);
}

library Say {
    address private constant CONSOLE = 0x000000000000000000636F6e736F6c652e6c6f67;

    function line(string memory name, uint256 value) internal view {
        (bool ok,) = CONSOLE.staticcall(abi.encodeWithSignature("log(string,uint256)", name, value));
        ok; // The console never fails, and a test must not depend on it.
    }
}

abstract contract Names {
    /// @dev In the order of Ledger.Reach.
    function _names() internal pure returns (string[49] memory) {
        return [
            "project Completed",
            "Refundable: funding expired",
            "Refundable: work expired",
            "Refundable: 3 strikes",
            "Refundable: 4 attempts",
            "result Released",
            "result Rejected",
            "result ApprovalOverturned",
            "result RejectionOverturned",
            "result Undecided",
            "verdict Upheld",
            "verdict Overturned",
            "Undecided: silence",
            "Undecided: panel never asked",
            "Undecided: panel draw failed",
            "draw Waiting",
            "draw Found",
            "draw Failed: no word",
            "draw Failed: expired with word",
            "draw Failed: busy seat",
            "draw Failed: 256 tries",
            "draw Failed: empty list",
            "reviewer silent",
            "reviewer Unavailable",
            "reviewer never drawn",
            "escrow expired InReview",
            "escrow expired Challenged",
            "verdict after the escrow left",
            "majority settled in the last second of the 10 days",
            "majority settled after the 10 days",
            "reserve smaller than the cut",
            "rejection accepted by resubmit",
            "third draw of an attempt",
            "late word ignored",
            "second word ignored",
            "draw split over calls",
            "seat topped up",
            "seat withdrawn",
            "seat pruned",
            "wallet staked again",
            "broken wrapper refused a call",
            "forbidden call refused",
            "project fully paid out",
            "wind down (I10)",
            "probe with an open exit (I11)",
            "Upheld, panel called by a stranger to the case",
            "Overturned, panel called by a stranger to the case",
            "Undecided, panel called by a stranger to the case",
            "withdrawal refused before 7 days"
        ];
    }
}

/// @dev What forge looks for in a campaign without forge-std.
struct FuzzSelector {
    address addr;
    bytes4[] selectors;
}

/// @notice Long random lives of the whole system, checked after every single step. Deterministic, so the counters
/// say what was really reached, which the forge campaign below cannot say: its counters start again with every run.
contract WalkTest is TestBase, Names {
    VmMeter private constant METER = VmMeter(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant STEPS = 2400;

    function test_walkReachesEverythingA() public {
        _twoLives(1);
    }

    function test_walkReachesEverythingB() public {
        _twoLives(3);
    }

    /// @dev One life with the normal group of 17 seats and one with the small quarrelsome group. Together they must
    /// reach every state in the list.
    function _twoLives(uint256 salt) private {
        METER.pauseGasMetering();
        Handler calm = _walk(salt, false);
        Handler crowded = _walk(salt + 1, true);
        string[49] memory names = _names();
        for (uint256 i = 0; i < 49; ++i) {
            uint256 times = calm.reach(i) + crowded.reach(i);
            Say.line(names[i], times);
            require(times > 0, string.concat("never reached: ", names[i]));
        }
    }

    function _walk(uint256 salt, bool crowded) private returns (Handler h) {
        h = new Handler(salt, crowded);
        for (uint256 i = 0; i < STEPS; ++i) {
            string memory text = h.problem();
            require(bytes(text).length == 0, string.concat("before step ", METER.toString(i), ": ", text));
            h.step(uint256(keccak256(abi.encode(salt, i))));
        }
        require(bytes(h.problem()).length == 0, h.problem());
    }
}

/// @notice The forge campaign. All properties are read by one function, because one campaign for each of the 15
/// would take 15 times as long; the message names the property.
contract CampaignTest is TestBase {
    VmMeter private constant METER = VmMeter(address(uint160(uint256(keccak256("hevm cheat code")))));
    Handler private handler;

    /// @dev Every run starts in the middle of a life, so that 64 calls are enough to meet deep states.
    function setUp() public {
        METER.pauseGasMetering();
        handler = new Handler(5, false);
        for (uint256 i = 0; i < 250; ++i) {
            handler.step(uint256(keccak256(abi.encode("setup", i))));
        }
        METER.resumeGasMetering();
    }

    function targetContracts() public view returns (address[] memory list) {
        list = new address[](1);
        list[0] = address(handler);
    }

    /// @dev One plain wallet. With a gas price above 0 the EVM pays unused gas back to the sender, and the fuzzer likes
    /// to send from the addresses of our contracts: their ETH balance would then grow for no reason of ours.
    function targetSenders() public pure returns (address[] memory list) {
        list = new address[](1);
        list[0] = address(0x5E4DE2);
    }

    function targetSelectors() public view returns (FuzzSelector[] memory list) {
        bytes4[] memory calls = new bytes4[](8);
        (calls[0], calls[1], calls[2]) = (Handler.progress.selector, Handler.step.selector, Handler.warp.selector);
        (calls[3], calls[4]) = (Handler.maintain.selector, Handler.misbehave.selector);
        (calls[5], calls[6]) = (Handler.setWrapper.selector, Handler.answer.selector);
        calls[7] = Handler.inspect.selector;
        list = new FuzzSelector[](1);
        list[0] = FuzzSelector(address(handler), calls);
    }

    /// forge-config: v3.invariant.fail_on_revert = true
    function invariant_I1toI15() public view {
        string memory text = handler.problem();
        require(bytes(text).length == 0, text);
    }
}
