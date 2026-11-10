// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TimelockTestBase} from "./TimelockedProtocolGovernor.t.sol";
import {TimelockedProtocolGovernor} from "../src/TimelockedProtocolGovernor.sol";
import {SandboxGovernanceConfig} from "../src/SandboxGovernanceConfig.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {ProjectToken} from "../src/ProjectToken.sol";
import {ProjectVestingVault} from "../src/ProjectVestingVault.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20 as LegacyIERC20} from "../src/interfaces/IERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @dev Test-only access to internal boundaries; not deployed by the package bootstrap.
contract RestrictedGovernorHooksHarness is TimelockedProtocolGovernor {
    constructor(IVotes asset, TimelockController t, SandboxGovernanceConfig c)
        TimelockedProtocolGovernor(asset, t, c, 1, 20, 0, 4)
    {}

    function hook(uint8 mode, uint256 id, address[] memory t, uint256[] memory v, bytes[] memory d, bytes32 hash)
        external
    {
        if (mode == 0) _propose(t, v, d, "hook", msg.sender);
        else if (mode == 1) _queueOperations(id, t, v, d, hash);
        else _executeOperations(id, t, v, d, hash);
    }
}

contract TimelockedProtocolGovernorSecurityTest is TimelockTestBase {
    function _denied(address[] memory t, uint256[] memory v, bytes[] memory d) internal {
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        governor.propose(t, v, d, "disallowed");
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        governor.queue(t, v, d, keccak256("disallowed"));
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        governor.execute(t, v, d, keccak256("disallowed"));
    }

    function _accessDenied(address caller, bytes32 role) internal {
        vm.expectRevert(abi.encodeWithSelector(IAccessControl.AccessControlUnauthorizedAccount.selector, caller, role));
    }

    function testDirectTimelockScheduleExecuteAndCancelUnauthorized() public {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        bytes32 proposer = timelock.PROPOSER_ROLE();
        bytes32 executor = timelock.EXECUTOR_ROLE();
        bytes32 canceller = timelock.CANCELLER_ROLE();
        _accessDenied(address(this), proposer);
        timelock.schedule(t[0], 0, d[0], 0, 0, 3600);
        _accessDenied(address(this), proposer);
        timelock.scheduleBatch(t, v, d, 0, 0, 3600);
        _accessDenied(address(this), executor);
        timelock.execute(t[0], 0, d[0], 0, 0);
        _accessDenied(address(this), executor);
        timelock.executeBatch(t, v, d, 0, 0);
        _accessDenied(address(this), canceller);
        timelock.cancel(bytes32(0));
        uint256 id = _succeed(30, "real queued operation");
        _queue(30, "real queued operation");
        vm.warp(governor.proposalEta(id));
        bytes32 salt = bytes20(address(governor)) ^ keccak256("real queued operation");
        _accessDenied(address(this), executor);
        timelock.executeBatch(t, v, d, 0, salt);
        assertEq(config.displayPageSize(), 20);
        _execute(30, "real queued operation");
        assertEq(config.displayPageSize(), 30);
    }

    function testRoleGrantDelayUpdateAndRoleLossAttacksFail() public {
        bytes32 proposer = timelock.PROPOSER_ROLE();
        _accessDenied(address(this), bytes32(0));
        timelock.grantRole(proposer, STRANGER);
        _accessDenied(address(this), bytes32(0));
        timelock.revokeRole(proposer, address(governor));
        vm.expectRevert(IAccessControl.AccessControlBadConfirmation.selector);
        timelock.renounceRole(proposer, address(governor));
        vm.expectRevert(abi.encodeWithSelector(TimelockController.TimelockUnauthorizedCaller.selector, address(this)));
        timelock.updateDelay(0);
        assertTrue(timelock.hasRole(proposer, address(governor)));
        assertTrue(!timelock.hasRole(proposer, STRANGER));
        assertEq(timelock.getMinDelay(), 3600);
    }

    function testGovernorAdminUpdateTimelockAndRelayAlwaysDenied() public {
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.updateTimelock(timelock);
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.setVotingDelay(2);
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.setVotingPeriod(30);
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.setProposalThreshold(99);
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.updateQuorumNumerator(99);
        vm.expectRevert(TimelockedProtocolGovernor.AdministrationDisabled.selector);
        governor.relay(address(config), 0, abi.encodeCall(config.setDisplayPageSize, (30)));
        (bool ok,) = address(governor).call(abi.encodeWithSignature("grantRole(bytes32,address)", bytes32(0), STRANGER));
        assertTrue(!ok);
        assertEq(governor.timelock(), address(timelock));
        assertEq(governor.votingDelay(), 1);
        assertEq(governor.quorumNumerator(), 4);
    }

    function testWrongTargetsIncludingTimelockAndGovernorSelfTargetingRejected() public {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        address[4] memory bad = [address(0), STRANGER, address(timelock), address(governor)];
        for (uint256 i; i < bad.length; ++i) {
            t[0] = bad[i];
            _denied(t, v, d);
        }
        t[0] = address(timelock);
        d[0] = abi.encodeCall(timelock.grantRole, (timelock.EXECUTOR_ROLE(), address(0)));
        _denied(t, v, d);
        d[0] = abi.encodeCall(timelock.updateDelay, (0));
        _denied(t, v, d);
        t[0] = address(governor);
        d[0] = abi.encodeCall(governor.updateTimelock, (timelock));
        _denied(t, v, d);
    }

    function testInvalidSelectorCalldataAndBoundsRejected() public {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        d[0] = hex"";
        _denied(t, v, d);
        d[0] = hex"deadbeef";
        _denied(t, v, d);
        d[0] = abi.encodeWithSignature("updateDelay(uint256)", 30);
        _denied(t, v, d);
        d[0] = bytes.concat(abi.encodeCall(config.setDisplayPageSize, (30)), bytes32(0));
        _denied(t, v, d);
        d[0] = abi.encodeCall(config.setDisplayPageSize, (0));
        _denied(t, v, d);
        d[0] = abi.encodeCall(config.setDisplayPageSize, (101));
        _denied(t, v, d);
        d[0] = abi.encodeCall(config.setDisplayPageSize, (type(uint256).max));
        _denied(t, v, d);
        vm.expectRevert(
            abi.encodeWithSelector(SandboxGovernanceConfig.UnauthorizedConfigCaller.selector, address(this))
        );
        config.setDisplayPageSize(30);
    }

    function testEthValueAndMaliciousBatchRejectedAtEveryPublicBoundary() public {
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        v[0] = 1;
        _denied(t, v, d);
        gvm.deal(address(this), 1 ether);
        v[0] = 0;
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        governor.execute{value: 1}(t, v, d, keccak256("not native"));
        address[] memory batch = new address[](2);
        batch[0] = address(config);
        batch[1] = address(timelock);
        uint256[] memory values = new uint256[](2);
        bytes[] memory data = new bytes[](2);
        data[0] = d[0];
        data[1] = abi.encodeCall(timelock.grantRole, (timelock.EXECUTOR_ROLE(), STRANGER));
        _denied(batch, values, data);
        batch[1] = address(config); // Even two individually allowed actions are excluded.
        data[1] = d[0];
        _denied(batch, values, data);
        _denied(new address[](0), new uint256[](0), new bytes[](0));
    }

    function testInternalHooksAlsoValidatePolicyAndProposalState() public {
        RestrictedGovernorHooksHarness h = new RestrictedGovernorHooksHarness(IVotes(address(votes)), timelock, config);
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        t[0] = STRANGER;
        for (uint8 mode; mode < 3; ++mode) {
            vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
            h.hook(mode, 0, t, v, d, 0);
        }
        t[0] = address(config);
        bytes32 hash = keccak256("unknown");
        uint256 id = h.hashProposal(t, v, d, hash);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, id));
        h.hook(1, id, t, v, d, hash);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, id));
        h.hook(2, id, t, v, d, hash);
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        h.hook(1, id + 1, t, v, d, hash);
    }

    function testPayloadOrDescriptionCannotBeChangedAfterSuccessfulVote() public {
        _succeed(30, "bound payload");
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(31);
        uint256 otherId = governor.hashProposal(t, v, d, keccak256("bound payload"));
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, otherId));
        _queue(31, "bound payload");
        _queue(30, "bound payload");
        uint256 id = governor.hashProposal(t, v, d, keccak256("bound payload"));
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, id));
        _execute(31, "bound payload");
        (t, v, d) = _payload(30);
        otherId = governor.hashProposal(t, v, d, keccak256("other description"));
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorNonexistentProposal.selector, otherId));
        _execute(30, "other description");
        assertEq(config.displayPageSize(), 20);
    }

    function testEscrowVestingAndTokenAllowancesRemainIsolated() public {
        MockUSDC funding = new MockUSDC(1000e6);
        MilestoneEscrow.MilestoneInput[] memory m = new MilestoneEscrow.MilestoneInput[](1);
        m[0] = MilestoneEscrow.MilestoneInput(1000e6, uint64(block.timestamp + 30 days), keccak256("unchanged"));
        MilestoneEscrow escrow = new MilestoneEscrow(
            LegacyIERC20(address(funding)), BOB, CAROL, 1000e6, uint64(block.timestamp + 1 days), 1 days, 1 days, m
        );
        funding.approve(address(escrow), 1000e6);
        escrow.contribute(1000e6);
        ProjectToken token = new ProjectToken("Sandbox isolation fixture", "SAFE", 1000 * UNIT, address(this));
        uint64 start = uint64(block.timestamp + 100);
        ProjectVestingVault vault =
            new ProjectVestingVault(IERC20(address(token)), CAROL, 100 * UNIT, start, start, start + 100);
        token.approve(address(vault), 100 * UNIT);
        vault.fund();
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        t[0] = address(escrow);
        d[0] = abi.encodeCall(escrow.withdrawReleasedFunds, ());
        _denied(t, v, d);
        t[0] = address(vault);
        d[0] = abi.encodeCall(vault.claim, ());
        _denied(t, v, d);
        t[0] = address(funding);
        d[0] = abi.encodeCall(funding.approve, (STRANGER, type(uint256).max));
        _denied(t, v, d);
        t[0] = address(token);
        d[0] = abi.encodeCall(token.transferFrom, (address(vault), STRANGER, 100 * UNIT));
        _denied(t, v, d);
        uint256 id = _succeed(30, "only sandbox");
        _queue(30, "only sandbox");
        vm.warp(governor.proposalEta(id));
        _execute(30, "only sandbox");
        assertEq(funding.balanceOf(address(escrow)), 1000e6);
        assertEq(escrow.totalContributed(), 1000e6);
        assertEq(escrow.contributions(address(this)), 1000e6);
        assertEq(escrow.totalCreatorWithdrawn(), 0);
        assertEq(escrow.totalRefunded(), 0);
        assertEq(token.balanceOf(address(vault)), 100 * UNIT);
        assertEq(vault.released(), 0);
        assertEq(token.allowance(address(vault), address(timelock)), 0);
        assertEq(funding.allowance(address(escrow), address(governor)), 0);
        assertEq(funding.balanceOf(address(timelock)), 0);
        assertEq(token.balanceOf(address(governor)), 0);
        assertEq(address(timelock).balance, 0);
        vm.prank(STRANGER);
        vault.claim();
        assertEq(token.balanceOf(CAROL), 100 * UNIT);
        assertEq(vault.released(), 100 * UNIT);
    }

    function testPrematureRenunciationReallyLocksMisconfiguredStandaloneController() public {
        // Negative bootstrap rehearsal, not the acceptance package: a reachable misconfiguration must be detected.
        TimelockController broken = new TimelockController(3600, new address[](0), new address[](0), address(this));
        broken.renounceRole(broken.DEFAULT_ADMIN_ROLE(), address(this));
        bytes32 proposer = broken.PROPOSER_ROLE();
        _accessDenied(address(this), bytes32(0));
        broken.grantRole(proposer, address(governor));
        assertTrue(!broken.hasRole(proposer, address(governor)));
        // Correct atomic bootstrap grants/verifies before renouncing; its package stays live after handover.
        uint256 id = _succeed(30, "post handover live");
        _queue(30, "post handover live");
        vm.warp(governor.proposalEta(id));
        _execute(30, "post handover live");
        assertEq(config.displayPageSize(), 30);
    }

    function testFuzzWrongTargetCannotReachSchedulingOrExecution(address target) public {
        vm.assume(target != address(config));
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        t[0] = target;
        _denied(t, v, d);
    }

    function testFuzzNonzeroValueAlwaysRejected(uint256 rawValue) public {
        uint256 value = bound(rawValue, 1, type(uint256).max);
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        v[0] = value;
        _denied(t, v, d);
    }

    function testFuzzUnknownCalldataRejected(bytes calldata rawData) public {
        vm.assume(rawData.length != 36);
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        d[0] = rawData;
        _denied(t, v, d);
    }

    function testFuzzWrongSelectorWithCanonicalLengthRejected(bytes4 selector, uint256 argument) public {
        vm.assume(selector != SandboxGovernanceConfig.setDisplayPageSize.selector);
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(30);
        d[0] = abi.encodeWithSelector(selector, argument);
        _denied(t, v, d);
    }

    function testFuzzOutOfBoundsPageSizeRejected(uint256 rawSize) public {
        vm.assume(rawSize == 0 || rawSize > 100);
        (address[] memory t, uint256[] memory v, bytes[] memory d) = _payload(rawSize);
        _denied(t, v, d);
    }
}
