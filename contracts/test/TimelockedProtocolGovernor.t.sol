// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {GovernanceVm} from "./ProtocolGovernor.t.sol";
import {GovernanceVotesFixture} from "./fixtures/GovernanceVotesFixture.sol";
import {SandboxGovernanceBootstrap} from "../src/SandboxGovernanceBootstrap.sol";
import {SandboxGovernanceConfig} from "../src/SandboxGovernanceConfig.sol";
import {TimelockedProtocolGovernor} from "../src/TimelockedProtocolGovernor.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";

abstract contract TimelockTestBase is TestBase {
    GovernanceVm internal constant gvm = GovernanceVm(address(vm));
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant CAROL = address(0xCA401);
    address internal constant STRANGER = address(0xF00);
    uint256 internal constant UNIT = 1e18;
    GovernanceVotesFixture internal votes;
    SandboxGovernanceBootstrap internal bootstrap;
    TimelockedProtocolGovernor internal governor;
    TimelockController internal timelock;
    SandboxGovernanceConfig internal config;

    function setUp() public virtual {
        gvm.roll(100);
        vm.warp(1_000_000);
        address[] memory holders = new address[](3);
        holders[0] = ALICE;
        holders[1] = BOB;
        holders[2] = CAROL;
        uint256[] memory balances = new uint256[](3);
        balances[0] = 600 * UNIT;
        balances[1] = 300 * UNIT;
        balances[2] = 100 * UNIT;
        votes = new GovernanceVotesFixture(holders, balances);
        bootstrap = new SandboxGovernanceBootstrap(IVotes(address(votes)), 1, 20, 0, 4, 3600);
        governor = bootstrap.governor();
        timelock = bootstrap.timelock();
        config = bootstrap.config();
        for (uint256 i; i < holders.length; ++i) {
            vm.prank(holders[i]);
            votes.delegate(holders[i]);
        }
        gvm.roll(101);
    }

    function _payload(uint256 size) internal view returns (address[] memory t, uint256[] memory v, bytes[] memory d) {
        t = new address[](1);
        v = new uint256[](1);
        d = new bytes[](1);
        t[0] = address(config);
        d[0] = abi.encodeCall(config.setDisplayPageSize, (size));
    }

    function _propose(uint256 size, string memory description) internal returns (uint256) {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(size);
        vm.prank(ALICE);
        return governor.propose(t, v, d, description);
    }

    function _active(uint256 id) internal {
        gvm.roll(governor.proposalSnapshot(id) + 1);
    }

    function _finish(uint256 id) internal {
        gvm.roll(governor.proposalDeadline(id) + 1);
    }

    function _vote(uint256 id, address voter, uint8 support) internal returns (uint256) {
        vm.prank(voter);
        return governor.castVote(id, support);
    }

    function _succeed(uint256 size, string memory description) internal returns (uint256 id) {
        id = _propose(size, description);
        _active(id);
        _vote(id, ALICE, 1);
        _finish(id);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Succeeded));
    }

    function _queue(uint256 size, string memory description) internal returns (uint256) {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(size);
        return governor.queue(t, v, d, keccak256(bytes(description)));
    }

    function _execute(uint256 size, string memory description) internal returns (uint256) {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(size);
        return governor.execute(t, v, d, keccak256(bytes(description)));
    }

    function _operation(uint256 size, string memory description) internal view returns (bytes32) {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(size);
        bytes32 salt = bytes20(address(governor)) ^ keccak256(bytes(description));
        return timelock.hashOperationBatch(t, v, d, 0, salt);
    }

    function _expectState(uint256 id, IGovernor.ProposalState actual, IGovernor.ProposalState expected) internal {
        vm.expectRevert(
            abi.encodeWithSelector(
                IGovernor.GovernorUnexpectedProposalState.selector, id, actual, bytes32(uint256(1) << uint8(expected))
            )
        );
    }
}

contract TimelockedProtocolGovernorTest is TimelockTestBase {
    event log_named_uint(string key, uint256 value);
    event log_named_bytes32(string key, bytes32 value);

    function testConfigRejectsZeroAndNoCodeAuthority() public {
        try new SandboxGovernanceConfig(address(0)) {
            revert("config accepted zero timelock");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(SandboxGovernanceConfig.InvalidTimelock.selector));
        }
        try new SandboxGovernanceConfig(STRANGER) {
            revert("config accepted codeless timelock");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(SandboxGovernanceConfig.InvalidTimelock.selector));
        }
    }

    function testLocalEndToEndQueueDelayExecuteAndEvents() public {
        assertEq(config.displayPageSize(), 20);
        gvm.recordLogs();
        uint256 id = _propose(30, "LOCAL ONLY page size 20 to 30");
        GovernanceVm.Log[] memory created = gvm.getRecordedLogs();
        assertEq(
            created[0].topics[0],
            keccak256("ProposalCreated(uint256,address,address[],uint256[],string[],bytes[],uint256,uint256,string)")
        );
        _active(id);
        assertEq(_vote(id, ALICE, 1), 600 * UNIT);
        assertEq(_vote(id, BOB, 0), 300 * UNIT);
        assertEq(_vote(id, CAROL, 2), 100 * UNIT);
        (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes) = governor.proposalVotes(id);
        assertEq(againstVotes, 300 * UNIT);
        assertEq(forVotes, 600 * UNIT);
        assertEq(abstainVotes, 100 * UNIT);
        assertEq(governor.quorum(governor.proposalSnapshot(id)), 40 * UNIT);
        _finish(id);
        gvm.recordLogs();
        assertEq(_queue(30, "LOCAL ONLY page size 20 to 30"), id);
        GovernanceVm.Log[] memory queued = gvm.getRecordedLogs();
        assertEq(queued[0].topics[0], keccak256("CallScheduled(bytes32,uint256,address,uint256,bytes,bytes32,uint256)"));
        assertEq(queued[queued.length - 1].topics[0], keccak256("ProposalQueued(uint256,uint256)"));
        bytes32 operation = _operation(30, "LOCAL ONLY page size 20 to 30");
        uint256 eta = governor.proposalEta(id);
        assertEq(timelock.getTimestamp(operation), eta);
        assertEq(eta, block.timestamp + 3600);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Queued));
        vm.warp(eta - 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                TimelockController.TimelockUnexpectedOperationState.selector, operation, bytes32(uint256(4))
            )
        );
        _execute(30, "LOCAL ONLY page size 20 to 30");
        assertEq(config.displayPageSize(), 20);
        vm.warp(eta);
        gvm.recordLogs();
        vm.prank(STRANGER); // Any keeper can trigger the approved Governor path; never direct Timelock execution.
        _execute(30, "LOCAL ONLY page size 20 to 30");
        GovernanceVm.Log[] memory executed = gvm.getRecordedLogs();
        assertEq(executed.length, 3);
        assertEq(executed[0].emitter, address(config));
        assertEq(executed[0].topics[0], keccak256("DisplayPageSizeChanged(uint256,uint256)"));
        (uint256 beforeValue, uint256 afterValue) = abi.decode(executed[0].data, (uint256, uint256));
        assertEq(beforeValue, 20);
        assertEq(afterValue, 30);
        assertEq(executed[1].topics[0], keccak256("CallExecuted(bytes32,uint256,address,uint256,bytes)"));
        assertEq(executed[2].topics[0], keccak256("ProposalExecuted(uint256)"));
        assertEq(config.displayPageSize(), 30);
        assertTrue(timelock.isOperationDone(operation));
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Executed));
        _expectState(id, IGovernor.ProposalState.Executed, IGovernor.ProposalState.Queued);
        _execute(30, "LOCAL ONLY page size 20 to 30");
        emit log_named_uint("proposalId", id);
        emit log_named_bytes32("operationId", operation);
        emit log_named_uint("snapshotBlock", governor.proposalSnapshot(id));
        emit log_named_uint("deadlineBlock", governor.proposalDeadline(id));
        emit log_named_uint("etaSeconds", eta);
        emit log_named_uint("finalDisplayPageSize", config.displayPageSize());
    }

    function testRoleInitializationAndHandover() public view {
        bytes32[3] memory roles = [timelock.PROPOSER_ROLE(), timelock.EXECUTOR_ROLE(), timelock.CANCELLER_ROLE()];
        for (uint256 i; i < roles.length; ++i) {
            assertTrue(timelock.hasRole(roles[i], address(governor)));
            assertTrue(!timelock.hasRole(roles[i], address(0)));
            assertTrue(!timelock.hasRole(roles[i], address(this)));
            assertTrue(!timelock.hasRole(roles[i], address(bootstrap)));
            assertTrue(!timelock.hasRole(roles[i], STRANGER));
        }
        assertTrue(timelock.hasRole(timelock.DEFAULT_ADMIN_ROLE(), address(timelock)));
        assertTrue(!timelock.hasRole(timelock.DEFAULT_ADMIN_ROLE(), address(this)));
        assertTrue(!timelock.hasRole(timelock.DEFAULT_ADMIN_ROLE(), address(bootstrap)));
        assertTrue(!timelock.hasRole(timelock.DEFAULT_ADMIN_ROLE(), address(governor)));
        assertEq(config.timelock(), address(timelock));
        assertEq(address(governor.sandbox()), address(config));
        assertEq(governor.timelock(), address(timelock));
        assertEq(timelock.getMinDelay(), 3600);
    }

    function testBeforeVotingAndBeforeQueueCannotExecute() public {
        uint256 id = _propose(30, "pending");
        _expectState(id, IGovernor.ProposalState.Pending, IGovernor.ProposalState.Succeeded);
        _queue(30, "pending");
        _active(id);
        _vote(id, ALICE, 1);
        _finish(id);
        _expectState(id, IGovernor.ProposalState.Succeeded, IGovernor.ProposalState.Queued);
        _execute(30, "pending");
        assertEq(config.displayPageSize(), 20);
    }

    function testQuorumNotReachedCannotQueue() public {
        uint256 id = _propose(30, "no quorum");
        _active(id);
        assertEq(_vote(id, STRANGER, 1), 0);
        _finish(id);
        _expectState(id, IGovernor.ProposalState.Defeated, IGovernor.ProposalState.Succeeded);
        _queue(30, "no quorum");
    }

    function testAgainstMajorityCannotQueue() public {
        uint256 id = _propose(30, "against wins");
        _active(id);
        _vote(id, ALICE, 0);
        _vote(id, BOB, 1);
        _finish(id);
        _expectState(id, IGovernor.ProposalState.Defeated, IGovernor.ProposalState.Succeeded);
        _queue(30, "against wins");
    }

    function testSnapshotPowerUnaffectedByTransferAfterSnapshot() public {
        uint256 id = _propose(30, "snapshot");
        _active(id);
        vm.prank(ALICE);
        votes.transfer(BOB, 600 * UNIT);
        assertEq(_vote(id, ALICE, 1), 600 * UNIT);
        assertEq(_vote(id, BOB, 1), 300 * UNIT);
        _finish(id);
        _queue(30, "snapshot");
        vm.warp(governor.proposalEta(id));
        _execute(30, "snapshot");
        assertEq(config.displayPageSize(), 30);
    }

    function testPendingCancelCannotRequeueOrReproposeSameId() public {
        uint256 id = _propose(30, "cancel pending");
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        vm.prank(BOB);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorUnableToCancel.selector, id, BOB));
        governor.cancel(t, v, d, keccak256("cancel pending"));
        vm.prank(ALICE);
        governor.cancel(t, v, d, keccak256("cancel pending"));
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Canceled));
        _expectState(id, IGovernor.ProposalState.Canceled, IGovernor.ProposalState.Succeeded);
        _queue(30, "cancel pending");
        vm.expectRevert(
            abi.encodeWithSelector(
                IGovernor.GovernorUnexpectedProposalState.selector, id, IGovernor.ProposalState.Canceled, bytes32(0)
            )
        );
        _propose(30, "cancel pending");
        uint256 fresh = _succeed(30, "new decision after cancel");
        assertTrue(fresh != id);
        _queue(30, "new decision after cancel");
    }

    function testQueuedCancelIsNotGrantedByExistingPendingOnlyPolicy() public {
        uint256 id = _succeed(30, "queued");
        _queue(30, "queued");
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        vm.prank(ALICE);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorUnableToCancel.selector, id, ALICE));
        governor.cancel(t, v, d, keccak256("queued"));
        assertTrue(timelock.isOperationPending(_operation(30, "queued")));
        vm.warp(governor.proposalEta(id));
        _execute(30, "queued");
        assertEq(config.displayPageSize(), 30);
    }

    function testPositiveProposalThresholdRejectsUnqualifiedProposer() public {
        SandboxGovernanceBootstrap other = new SandboxGovernanceBootstrap(IVotes(address(votes)), 1, 20, 1, 4, 3600);
        TimelockedProtocolGovernor otherGovernor = other.governor();
        address[] memory t = new address[](1);
        t[0] = address(other.config());
        uint256[] memory v = new uint256[](1);
        bytes[] memory d = new bytes[](1);
        d[0] = abi.encodeCall(config.setDisplayPageSize, (30));
        vm.prank(STRANGER);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInsufficientProposerVotes.selector, STRANGER, 0, 1));
        otherGovernor.propose(t, v, d, "threshold");
    }

    function testBootstrapRejectsZeroDelay() public {
        vm.expectRevert(SandboxGovernanceBootstrap.InvalidDelay.selector);
        new SandboxGovernanceBootstrap(IVotes(address(votes)), 1, 20, 0, 4, 0);
    }

    function testFuzzBoundedPageSizeLifecycle(uint256 rawSize) public {
        uint256 size = bound(rawSize, 1, 100);
        uint256 id = _succeed(size, "fuzz allowed page size");
        _queue(size, "fuzz allowed page size");
        vm.warp(governor.proposalEta(id));
        _execute(size, "fuzz allowed page size");
        assertEq(config.displayPageSize(), size);
        assertTrue(timelock.isOperationDone(_operation(size, "fuzz allowed page size")));
    }
}
