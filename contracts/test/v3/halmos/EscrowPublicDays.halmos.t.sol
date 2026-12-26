// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";

interface HalmosVm {
    function warp(uint256 time) external;
    function prank(address who) external;
    function assume(bool condition) external pure;
}

/// @notice I4 for one call: creatorCredit cannot rise before the 3 public days after the approval are over.
/// @dev Run from contracts/ with forge 1.8.4 first in PATH:
///   FOUNDRY_PROFILE=v3 FOUNDRY_DYNAMIC_TEST_LINKING=false FOUNDRY_OUT=cache/halmos-v3-out \
///   FOUNDRY_CACHE_PATH=cache/halmos-v3-cache halmos --contract EscrowPublicDaysHalmos \
///   --forge-build-out cache/halmos-v3-out --loop 6 --solver z3
///
/// The escrow is the real one and this contract plays the coordinator. The history before the call is concrete: a
/// project of three milestones whose first one was paid, so there is already credit that a wrong step could add to.
/// The one call is symbolic in everything: the caller (the coordinator and the creator included), the selector, the
/// argument (no function of the escrow takes more than one word) and the time.
contract EscrowPublicDaysHalmos {
    HalmosVm internal constant vm = HalmosVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant START = 1_800_000_000;
    address internal constant CREATOR = address(0xC0001);

    MockUSDC internal token;
    MilestoneEscrow internal escrow;
    uint256 internal decidedAt;

    function setUp() public {
        vm.warp(START);
        token = new MockUSDC(1_000e6);
        IMilestoneEscrow.Terms[] memory terms = new IMilestoneEscrow.Terms[](3);
        terms[0] = IMilestoneEscrow.Terms(150e6, 30 days);
        terms[1] = IMilestoneEscrow.Terms(150e6, 30 days);
        terms[2] = IMilestoneEscrow.Terms(150e6, 30 days);
        escrow = new MilestoneEscrow(CREATOR, address(this), IERC20(address(token)), uint64(START + 30 days), terms);
        token.approve(address(escrow), type(uint256).max);
        escrow.contribute(450e6);
        escrow.onSubmit();
        escrow.onDecision(true);
        vm.warp(START + 3 days + 1);
        escrow.finalize();
        assert(escrow.creatorCredit() == 150e6);
        escrow.onSubmit();
        // The second milestone is now InReview, and the stage began at this second.
        decidedAt = START + 3 days + 1;
    }

    /// @dev One call, everything symbolic. Returns by how much it raised the credit.
    function _anyCall(address caller, bytes4 selector, uint256 word, uint256 time) internal returns (bool rose) {
        vm.assume(time < 2 ** 63); // The escrow keeps times in 64 bits; this leaves 290 billion years.
        uint256 before = escrow.creatorCredit();
        vm.warp(time);
        vm.prank(caller);
        (bool ok,) = address(escrow).call(abi.encodePacked(selector, word));
        ok; // A refused call cannot change the credit, and the caller checks exactly that number.
        rose = escrow.creatorCredit() > before;
    }

    /// @dev Approved and not challenged: the credit may rise, but only after the third day.
    function check_heldApproval(address caller, bytes4 selector, uint256 word, uint256 time) public {
        escrow.onDecision(true);
        vm.assume(time >= decidedAt);
        bool rose = _anyCall(caller, selector, word, time);
        assert(!rose || time > decidedAt + 3 days);
    }

    /// @dev Challenged at any second of the 3 days: no single call pays, whatever the time. An upheld verdict only
    /// brings the approval back.
    function check_challengedApproval(address caller, bytes4 selector, uint256 word, uint256 at, uint256 time) public {
        escrow.onDecision(true);
        vm.assume(at >= decidedAt && at <= decidedAt + 3 days && time >= at);
        vm.warp(at);
        escrow.onChallenge();
        assert(!_anyCall(caller, selector, word, time));
    }

    /// @dev Challenged and upheld early. The 3 days still count from the approval, not from the verdict.
    function check_heldAgainAfterVerdict(
        address caller,
        bytes4 selector,
        uint256 word,
        uint256 at,
        uint256 verdictAt,
        uint256 time
    ) public {
        escrow.onDecision(true);
        vm.assume(at >= decidedAt && at <= decidedAt + 3 days);
        vm.assume(verdictAt >= at && verdictAt <= at + 10 days && time >= verdictAt);
        vm.warp(at);
        escrow.onChallenge();
        vm.warp(verdictAt);
        escrow.onVerdict(true);
        bool rose = _anyCall(caller, selector, word, time);
        assert(!rose || time > decidedAt + 3 days);
    }

    /// @dev Not decided yet: no single call pays, the decision included.
    function check_inReview(address caller, bytes4 selector, uint256 word, uint256 time) public {
        vm.assume(time >= decidedAt);
        assert(!_anyCall(caller, selector, word, time));
    }

    /// @dev Rejected: no single call pays.
    function check_heldRejection(address caller, bytes4 selector, uint256 word, uint256 time) public {
        escrow.onDecision(false);
        vm.assume(time >= decidedAt);
        assert(!_anyCall(caller, selector, word, time));
    }

    // Each of these states a rule that is wrong on purpose. Halmos must answer FAIL with a counterexample; a PASS
    // would mean that the proofs above look at nothing.

    /// @dev Wrong by one second: "later than 3 days and 1 second".
    function check_mustFail_oneSecondMore(address caller, bytes4 selector, uint256 word, uint256 time) public {
        escrow.onDecision(true);
        vm.assume(time >= decidedAt);
        bool rose = _anyCall(caller, selector, word, time);
        assert(!rose || time > decidedAt + 3 days + 1);
    }

    /// @dev Wrong: "after an upheld verdict the credit never rises".
    function check_mustFail_neverAfterVerdict(address caller, bytes4 selector, uint256 word, uint256 time) public {
        escrow.onDecision(true);
        escrow.onChallenge();
        escrow.onVerdict(true);
        vm.assume(time >= decidedAt);
        assert(!_anyCall(caller, selector, word, time));
    }

    /// @dev Wrong: "no single call changes the state of a challenged project". Shows that the symbolic call reaches
    /// the functions that only the coordinator may use.
    function check_mustFail_challengedNeverMoves(address caller, bytes4 selector, uint256 word, uint256 time) public {
        escrow.onDecision(true);
        escrow.onChallenge();
        vm.assume(time >= decidedAt && time <= decidedAt + 10 days);
        _anyCall(caller, selector, word, time);
        assert(escrow.stage() == IMilestoneEscrow.Stage.Challenged);
    }
}
