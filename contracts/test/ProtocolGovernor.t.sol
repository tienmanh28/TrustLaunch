// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {
    GovernanceVotesFixture,
    TimestampVotesFixture,
    MissingClockVotesFixture
} from "./fixtures/GovernanceVotesFixture.sol";
import {ProtocolGovernor} from "../src/ProtocolGovernor.sol";
import {Governor} from "@openzeppelin/contracts/governance/Governor.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {
    GovernorVotesQuorumFraction
} from "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {Votes} from "@openzeppelin/contracts/governance/utils/Votes.sol";

interface GovernanceVm {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }

    function roll(uint256 number) external;
    function getBlockNumber() external view returns (uint256);
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function deal(address account, uint256 balance) external;
}

abstract contract GovernanceTestBase is TestBase {
    GovernanceVm internal constant govVm = GovernanceVm(address(vm));
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant CAROL = address(0xCA401);
    address internal constant DAVE = address(0xDA7E);
    address internal constant ZERO_POWER = address(0xF00);
    uint256 internal constant UNIT = 1e18;
    GovernanceVotesFixture internal votes;
    ProtocolGovernor internal governor;

    function setUp() public virtual {
        govVm.roll(100);
        vm.warp(1_000_000);
        votes = _asset(600 * UNIT, 250 * UNIT, 100 * UNIT, 50 * UNIT);
        governor = _governor(votes, 1, 20, 0, 4);
        _delegate(votes, ALICE, ALICE);
        _delegate(votes, BOB, BOB);
        _delegate(votes, CAROL, CAROL);
        _delegate(votes, DAVE, DAVE);
        _roll();
    }

    function _asset(uint256 a, uint256 b, uint256 c, uint256 d) internal returns (GovernanceVotesFixture) {
        address[] memory holders = new address[](4);
        holders[0] = ALICE;
        holders[1] = BOB;
        holders[2] = CAROL;
        holders[3] = DAVE;
        uint256[] memory balances = new uint256[](4);
        balances[0] = a;
        balances[1] = b;
        balances[2] = c;
        balances[3] = d;
        return new GovernanceVotesFixture(holders, balances);
    }

    function _governor(GovernanceVotesFixture asset, uint48 delay, uint32 period, uint256 threshold, uint256 q)
        internal
        returns (ProtocolGovernor)
    {
        return new ProtocolGovernor(IVotes(address(asset)), delay, period, threshold, q);
    }

    function _delegate(GovernanceVotesFixture asset, address holder, address delegatee) internal {
        vm.prank(holder);
        asset.delegate(delegatee);
    }

    function _roll() internal {
        govVm.roll(govVm.getBlockNumber() + 1);
    }

    function _payload(address target, bytes memory data)
        internal
        pure
        returns (address[] memory targets, uint256[] memory values, bytes[] memory calldatas)
    {
        targets = new address[](1);
        values = new uint256[](1);
        calldatas = new bytes[](1);
        targets[0] = target;
        calldatas[0] = data;
    }

    function _propose(ProtocolGovernor g, string memory description) internal returns (uint256) {
        (address[] memory targets, uint256[] memory values, bytes[] memory data) =
            _payload(address(0xBEEF), hex"12345678");
        vm.prank(ALICE);
        return g.propose(targets, values, data, description);
    }

    function _activate(ProtocolGovernor g, uint256 id) internal {
        govVm.roll(g.proposalSnapshot(id) + 1);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Active));
    }

    function _finish(ProtocolGovernor g, uint256 id) internal {
        govVm.roll(g.proposalDeadline(id) + 1);
    }

    function _vote(ProtocolGovernor g, uint256 id, address voter, uint8 support) internal returns (uint256) {
        vm.prank(voter);
        return g.castVote(id, support);
    }

    function _expectActiveState(uint256 id, IGovernor.ProposalState actual) internal {
        vm.expectRevert(
            abi.encodeWithSelector(IGovernor.GovernorUnexpectedProposalState.selector, id, actual, bytes32(uint256(2)))
        );
    }
}

contract ProtocolGovernorTest is GovernanceTestBase {
    function testConstructorUsesDedicatedAssetAndLocalSettings() public view {
        assertEq(address(governor.token()), address(votes));
        assertEq(governor.votingDelay(), 1);
        assertEq(governor.votingPeriod(), 20);
        assertEq(governor.proposalThreshold(), 0);
        assertEq(governor.quorumNumerator(), 4);
        assertEq(governor.quorumDenominator(), 100);
        assertEq(keccak256(bytes(governor.COUNTING_MODE())), keccak256("support=bravo&quorum=for,abstain"));
    }

    function testConstructorRejectsMissingAssetAndEOA() public {
        try new ProtocolGovernor(IVotes(address(0)), 1, 20, 0, 4) {
            revert("governor accepted zero voting asset");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProtocolGovernor.InvalidVotingAsset.selector));
        }
        try new ProtocolGovernor(IVotes(ALICE), 1, 20, 0, 4) {
            revert("governor accepted EOA voting asset");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProtocolGovernor.InvalidVotingAsset.selector));
        }
    }

    function testConstructorRejectsTimestampAndLegacyClockFallback() public {
        address[] memory holders = new address[](0);
        uint256[] memory balances = new uint256[](0);
        TimestampVotesFixture timestampAsset = new TimestampVotesFixture(holders, balances);
        try new ProtocolGovernor(IVotes(address(timestampAsset)), 1, 20, 0, 4) {
            revert("governor accepted timestamp clock");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProtocolGovernor.UnsupportedVotingClock.selector));
        }
        MissingClockVotesFixture legacy = new MissingClockVotesFixture();
        try new ProtocolGovernor(IVotes(address(legacy)), 1, 20, 0, 4) {
            revert("governor accepted legacy clock fallback");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProtocolGovernor.UnsupportedVotingClock.selector));
        }
    }

    function testConstructorRejectsZeroDelayPeriodAndInvalidQuorum() public {
        vm.expectRevert(ProtocolGovernor.InvalidVotingDelay.selector);
        _governor(votes, 0, 20, 0, 4);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInvalidVotingPeriod.selector, 0));
        _governor(votes, 1, 0, 0, 4);
        vm.expectRevert(ProtocolGovernor.InvalidQuorum.selector);
        _governor(votes, 1, 20, 0, 0);
        vm.expectRevert(
            abi.encodeWithSelector(GovernorVotesQuorumFraction.GovernorInvalidQuorumFraction.selector, 101, 100)
        );
        _governor(votes, 1, 20, 0, 101);
    }

    function testERC6372ClockUsesBlocksNotTimestamp() public {
        uint256 clock = governor.clock();
        assertEq(clock, govVm.getBlockNumber());
        assertEq(keccak256(bytes(governor.CLOCK_MODE())), keccak256("mode=blocknumber&from=default"));
        vm.warp(9_999_999);
        assertEq(governor.clock(), clock);
        _roll();
        assertEq(governor.clock(), clock + 1);
    }

    function testProposalIdentifierFieldsAndCreationEvent() public {
        (address[] memory targets, uint256[] memory values, bytes[] memory data) = _payload(BOB, hex"12345678");
        string memory description = "LOCAL TEST signal only";
        uint256 expected = uint256(keccak256(abi.encode(targets, values, data, keccak256(bytes(description)))));
        uint256 beforeBlock = govVm.getBlockNumber();
        govVm.recordLogs();
        vm.prank(ALICE);
        uint256 id = governor.propose(targets, values, data, description);
        GovernanceVm.Log[] memory logs = govVm.getRecordedLogs();
        assertEq(id, expected);
        assertEq(governor.hashProposal(targets, values, data, keccak256(bytes(description))), expected);
        assertEq(governor.getProposalId(targets, values, data, keccak256(bytes(description))), expected);
        assertEq(governor.proposalProposer(id), ALICE);
        assertEq(governor.proposalSnapshot(id), beforeBlock + 1);
        assertEq(governor.proposalDeadline(id), beforeBlock + 21);
        assertEq(logs.length, 1);
        assertEq(logs[0].emitter, address(governor));
        assertEq(
            logs[0].topics[0],
            keccak256("ProposalCreated(uint256,address,address[],uint256[],string[],bytes[],uint256,uint256,string)")
        );
        (uint256 eventId, address proposer,,,,, uint256 start, uint256 end, string memory text) = abi.decode(
            logs[0].data, (uint256, address, address[], uint256[], string[], bytes[], uint256, uint256, string)
        );
        assertEq(eventId, id);
        assertEq(proposer, ALICE);
        assertEq(start, governor.proposalSnapshot(id));
        assertEq(end, governor.proposalDeadline(id));
        assertEq(keccak256(bytes(text)), keccak256(bytes(description)));
    }

    function testProposalRejectsEmptyAndMismatchedArrays() public {
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInvalidProposalLength.selector, 0, 0, 0));
        governor.propose(new address[](0), new uint256[](0), new bytes[](0), "empty");
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInvalidProposalLength.selector, 1, 1, 0));
        governor.propose(new address[](1), new uint256[](0), new bytes[](1), "length mismatch");
    }

    function testDuplicateProposalAndUnknownIdRevert() public {
        uint256 id = _propose(governor, "same");
        vm.expectRevert(
            abi.encodeWithSelector(
                IGovernor.GovernorUnexpectedProposalState.selector, id, IGovernor.ProposalState.Pending, bytes32(0)
            )
        );
        _propose(governor, "same");
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, 0));
        governor.state(0);
    }

    function testThresholdUsesPastDelegatedPowerIncludingExactBoundary() public {
        ProtocolGovernor g = _governor(votes, 1, 20, 600 * UNIT, 4);
        _propose(g, "threshold exact");
        (address[] memory targets, uint256[] memory values, bytes[] memory data) = _payload(BOB, hex"12345678");
        vm.prank(BOB);
        vm.expectRevert(
            abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, BOB, 250 * UNIT, 600 * UNIT)
        );
        g.propose(targets, values, data, "threshold below");
        _delegate(votes, BOB, ZERO_POWER);
        vm.prank(ZERO_POWER);
        vm.expectRevert(
            abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, ZERO_POWER, 0, 600 * UNIT)
        );
        g.propose(targets, values, data, "same block delegation cannot meet threshold");
    }

    function testNonzeroThresholdRequiresDelegationAndPriorBlock() public {
        GovernanceVotesFixture asset = _asset(10, 0, 0, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, 10, 4);
        _roll();
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, ALICE, 0, 10));
        _propose(g, "not delegated");
        _delegate(asset, ALICE, ALICE);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, ALICE, 0, 10));
        _propose(g, "delegation too recent");
        _roll();
        _propose(g, "delegation ready");
    }

    function testVotingDelayPeriodAndInclusiveDeadline() public {
        ProtocolGovernor g = _governor(votes, 3, 7, 0, 4);
        uint256 nowBlock = govVm.getBlockNumber();
        uint256 id = _propose(g, "boundaries");
        assertEq(g.proposalSnapshot(id), nowBlock + 3);
        assertEq(g.proposalDeadline(id), nowBlock + 10);
        _expectActiveState(id, IGovernor.ProposalState.Pending);
        _vote(g, id, ALICE, 1);
        govVm.roll(g.proposalSnapshot(id));
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Pending));
        _expectActiveState(id, IGovernor.ProposalState.Pending);
        _vote(g, id, ALICE, 1);
        govVm.roll(g.proposalSnapshot(id) + 1);
        assertEq(_vote(g, id, ALICE, 1), 600 * UNIT);
        govVm.roll(g.proposalDeadline(id));
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Active));
        _vote(g, id, BOB, 2);
        _finish(g, id);
        _expectActiveState(id, IGovernor.ProposalState.Succeeded);
        _vote(g, id, CAROL, 1);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Succeeded));
    }

    function testForAgainstAbstainCountsAndVoteEvent() public {
        uint256 id = _propose(governor, "count and event");
        _activate(governor, id);
        govVm.recordLogs();
        _vote(governor, id, ALICE, 1);
        GovernanceVm.Log[] memory logs = govVm.getRecordedLogs();
        assertEq(logs.length, 1);
        assertEq(logs[0].topics[0], keccak256("VoteCast(address,uint256,uint8,uint256,string)"));
        assertEq(logs[0].topics[1], bytes32(uint256(uint160(ALICE))));
        (uint256 eventId, uint8 support, uint256 weight,) = abi.decode(logs[0].data, (uint256, uint8, uint256, string));
        assertEq(eventId, id);
        assertEq(support, 1);
        assertEq(weight, 600 * UNIT);
        _vote(governor, id, BOB, 0);
        _vote(governor, id, CAROL, 2);
        (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes) = governor.proposalVotes(id);
        assertEq(againstVotes, 250 * UNIT);
        assertEq(forVotes, 600 * UNIT);
        assertEq(abstainVotes, 100 * UNIT);
        assertTrue(governor.hasVoted(id, ALICE));
    }

    function testDuplicateVoteAndInvalidSupportCannotAlterTallies() public {
        uint256 id = _propose(governor, "duplicates");
        _activate(governor, id);
        vm.expectRevert(IGovernor.GovernorInvalidVoteType.selector);
        _vote(governor, id, ALICE, 3);
        assertTrue(!governor.hasVoted(id, ALICE));
        _vote(governor, id, ALICE, 1);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorAlreadyCastVote.selector, ALICE));
        _vote(governor, id, ALICE, 0);
        (uint256 againstVotes, uint256 forVotes,) = governor.proposalVotes(id);
        assertEq(againstVotes, 0);
        assertEq(forVotes, 600 * UNIT);
    }

    function testAlternateVoteEntryPointsShareDuplicateProtection() public {
        uint256 id = _propose(governor, "vote paths");
        _activate(governor, id);
        vm.prank(ALICE);
        governor.castVoteWithReasonAndParams(id, 1, "local reason", hex"");
        vm.prank(ALICE);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorAlreadyCastVote.selector, ALICE));
        governor.castVoteWithReason(id, 2, "cannot vote twice");
        (, uint256 forVotes,) = governor.proposalVotes(id);
        assertEq(forVotes, 600 * UNIT);
    }

    function testZeroVotingPowerRecordsZeroAndCannotVoteTwice() public {
        uint256 id = _propose(governor, "zero voting power");
        _activate(governor, id);
        assertEq(_vote(governor, id, ZERO_POWER, 1), 0);
        assertTrue(governor.hasVoted(id, ZERO_POWER));
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorAlreadyCastVote.selector, ZERO_POWER));
        _vote(governor, id, ZERO_POWER, 1);
        _finish(governor, id);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testUndelegatedBalanceIsNotVotingPowerButCountsInQuorumSupply() public {
        GovernanceVotesFixture asset = _asset(1000, 0, 0, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        uint256 id = _propose(g, "no delegation");
        _activate(g, id);
        assertEq(asset.balanceOf(ALICE), 1000);
        assertEq(_vote(g, id, ALICE, 1), 0);
        assertEq(g.quorum(g.proposalSnapshot(id)), 40);
        _finish(g, id);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testDelegationBeforeSnapshotCountsAtSnapshot() public {
        uint256 id = _propose(governor, "delegation");
        govVm.roll(governor.proposalSnapshot(id));
        _delegate(votes, BOB, ALICE);
        _activate(governor, id);
        assertEq(_vote(governor, id, ALICE, 1), 850 * UNIT);
        assertEq(_vote(governor, id, BOB, 1), 0);
    }

    function testTransferAndDelegationAfterSnapshotCannotReuseVotes() public {
        uint256 id = _propose(governor, "immutable snapshot");
        _activate(governor, id);
        vm.prank(ALICE);
        votes.transfer(BOB, 600 * UNIT);
        _delegate(votes, BOB, CAROL);
        assertEq(votes.getVotes(ALICE), 0);
        assertEq(_vote(governor, id, ALICE, 1), 600 * UNIT);
        assertEq(_vote(governor, id, BOB, 1), 250 * UNIT);
        assertEq(_vote(governor, id, CAROL, 1), 100 * UNIT);
        (, uint256 forVotes,) = governor.proposalVotes(id);
        assertEq(forVotes, 950 * UNIT);
    }

    function testPastVotesRejectCurrentOrFutureBlock() public {
        vm.expectRevert(
            abi.encodeWithSelector(Votes.ERC5805FutureLookup.selector, govVm.getBlockNumber(), governor.clock())
        );
        governor.getVotes(ALICE, govVm.getBlockNumber());
        vm.expectRevert(
            abi.encodeWithSelector(Votes.ERC5805FutureLookup.selector, govVm.getBlockNumber() + 1, governor.clock())
        );
        governor.quorum(govVm.getBlockNumber() + 1);
    }

    function testQuorumBelowBoundaryDefeatedDespiteForMajority() public {
        GovernanceVotesFixture asset = _asset(39, 0, 0, 961);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        uint256 id = _propose(g, "below quorum");
        _activate(g, id);
        _vote(g, id, ALICE, 1);
        assertEq(g.quorum(g.proposalSnapshot(id)), 40);
        _finish(g, id);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testQuorumExactBoundarySucceededAndAbstainContributes() public {
        GovernanceVotesFixture asset = _asset(1, 0, 39, 960);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        _delegate(asset, CAROL, CAROL);
        uint256 id = _propose(g, "exact quorum");
        _activate(g, id);
        _vote(g, id, ALICE, 1);
        _vote(g, id, CAROL, 2);
        _finish(g, id);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Succeeded));
    }

    function testAgainstVotesDoNotCountTowardQuorum() public {
        GovernanceVotesFixture asset = _asset(20, 19, 0, 961);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        _delegate(asset, BOB, BOB);
        uint256 id = _propose(g, "against excluded");
        _activate(g, id);
        _vote(g, id, ALICE, 1);
        _vote(g, id, BOB, 0);
        _finish(g, id);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testTieAndAbstainOnlyDefeatedEvenWithQuorum() public {
        GovernanceVotesFixture asset = _asset(100, 100, 800, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        _delegate(asset, BOB, BOB);
        _delegate(asset, CAROL, CAROL);
        uint256 tie = _propose(g, "tie");
        uint256 abstain = _propose(g, "abstain only");
        _activate(g, tie);
        _vote(g, tie, ALICE, 1);
        _vote(g, tie, BOB, 0);
        _vote(g, abstain, CAROL, 2);
        _finish(g, tie);
        assertEq(uint256(g.state(tie)), uint256(IGovernor.ProposalState.Defeated));
        assertEq(uint256(g.state(abstain)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testAgainstMajorityDefeatsProposalEvenWhenQuorumReached() public {
        uint256 id = _propose(governor, "against majority");
        _activate(governor, id);
        _vote(governor, id, ALICE, 0);
        _vote(governor, id, BOB, 1);
        assertTrue(250 * UNIT >= governor.quorum(governor.proposalSnapshot(id)));
        _finish(governor, id);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Defeated));
    }

    function testTinySupplyRoundsQuorumDownButStillNeedsStrictMajority() public {
        GovernanceVotesFixture asset = _asset(1, 0, 0, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        uint256 id = _propose(g, "tiny supply rounding");
        _activate(g, id);
        assertEq(g.quorum(g.proposalSnapshot(id)), 0); // Actual OZ floor semantics; not a safe production policy.
        _vote(g, id, ALICE, 1);
        _finish(g, id);
        assertEq(uint256(g.state(id)), uint256(IGovernor.ProposalState.Succeeded));
    }

    function testProposerCanCancelOnlyWhilePendingWithEvent() public {
        (address[] memory targets, uint256[] memory values, bytes[] memory data) =
            _payload(address(0xBEEF), hex"12345678");
        uint256 id = _propose(governor, "cancel");
        vm.prank(BOB);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorUnableToCancel.selector, id, BOB));
        governor.cancel(targets, values, data, keccak256("cancel"));
        govVm.recordLogs();
        vm.prank(ALICE);
        governor.cancel(targets, values, data, keccak256("cancel"));
        GovernanceVm.Log[] memory logs = govVm.getRecordedLogs();
        assertEq(logs[0].topics[0], keccak256("ProposalCanceled(uint256)"));
        assertEq(abi.decode(logs[0].data, (uint256)), id);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Canceled));
        uint256 active = _propose(governor, "active cancel");
        _activate(governor, active);
        vm.prank(ALICE);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorUnableToCancel.selector, active, ALICE));
        governor.cancel(targets, values, data, keccak256("active cancel"));
    }

    function testFuzzRandomBalancesAndVoteDistributions(uint96[4] calldata balances, uint8[4] calldata rawChoices)
        public
    {
        GovernanceVotesFixture asset = _asset(balances[0], balances[1], balances[2], balances[3]);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        address[4] memory holders = [ALICE, BOB, CAROL, DAVE];
        uint256[3] memory expected;
        uint256 supply;
        for (uint256 i; i < 4; ++i) {
            _delegate(asset, holders[i], holders[i]);
        }
        uint256 id = _propose(g, "fuzz distributions");
        _activate(g, id);
        for (uint256 i; i < 4; ++i) {
            uint8 choice = rawChoices[i] % 3;
            assertEq(_vote(g, id, holders[i], choice), balances[i]);
            expected[choice] += balances[i];
            supply += balances[i];
        }
        (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes) = g.proposalVotes(id);
        assertEq(againstVotes, expected[0]);
        assertEq(forVotes, expected[1]);
        assertEq(abstainVotes, expected[2]);
        assertEq(againstVotes + forVotes + abstainVotes, supply);
        _finish(g, id);
        bool succeeded = expected[1] + expected[2] >= supply * 4 / 100 && expected[1] > expected[0];
        assertEq(
            uint256(g.state(id)),
            uint256(succeeded ? IGovernor.ProposalState.Succeeded : IGovernor.ProposalState.Defeated)
        );
    }

    function testFuzzQuorumBoundary(uint96 rawSupply, uint8 rawQ, bool exact) public {
        uint256 supply = uint256(rawSupply) + 100;
        uint256 q = uint256(rawQ) % 100 + 1;
        uint256 required = supply * q / 100;
        uint256 participation = exact ? required : required - 1;
        GovernanceVotesFixture asset = _asset(participation, 0, 0, supply - participation);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, q);
        _delegate(asset, ALICE, ALICE);
        uint256 id = _propose(g, "fuzz quorum");
        _activate(g, id);
        assertEq(g.quorum(g.proposalSnapshot(id)), required);
        _vote(g, id, ALICE, 1);
        _finish(g, id);
        bool succeeded = exact && participation > 0;
        assertEq(
            uint256(g.state(id)),
            uint256(succeeded ? IGovernor.ProposalState.Succeeded : IGovernor.ProposalState.Defeated)
        );
    }

    function testFuzzDelegationChangesKeepSnapshot(uint96 rawA, uint96 rawB, uint96 rawTransfer) public {
        uint256 a = uint256(rawA) + 1;
        uint256 b = uint256(rawB) + 1;
        GovernanceVotesFixture asset = _asset(a, b, 0, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, 0, 4);
        _delegate(asset, ALICE, ALICE);
        _delegate(asset, BOB, ALICE);
        uint256 id = _propose(g, "fuzz snapshot");
        _activate(g, id);
        uint256 snapshot = g.proposalSnapshot(id);
        uint256 historical = g.getVotes(ALICE, snapshot);
        _delegate(asset, BOB, BOB);
        vm.prank(ALICE);
        asset.transfer(BOB, uint256(rawTransfer) % (a + 1));
        _delegate(asset, ALICE, CAROL);
        _roll();
        assertEq(g.getVotes(ALICE, snapshot), historical);
        assertEq(historical, a + b);
        assertEq(_vote(g, id, ALICE, 1), a + b);
        assertEq(_vote(g, id, BOB, 1), 0);
        assertEq(_vote(g, id, CAROL, 1), 0);
        (, uint256 forVotes,) = g.proposalVotes(id);
        assertEq(forVotes, a + b);
    }

    function testFuzzThresholdUsesExactlyPastVotes(uint96 rawBalance, uint96 rawThreshold) public {
        uint256 balance = uint256(rawBalance);
        uint256 threshold = uint256(rawThreshold);
        GovernanceVotesFixture asset = _asset(balance, 0, 0, 0);
        ProtocolGovernor g = _governor(asset, 1, 20, threshold, 4);
        _delegate(asset, ALICE, ALICE);
        _roll();
        if (balance < threshold) {
            vm.expectRevert(
                abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, ALICE, balance, threshold)
            );
        }
        _propose(g, "fuzz threshold");
    }
}
