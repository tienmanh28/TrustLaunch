// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {GovernanceVm} from "./ProtocolGovernor.t.sol";
import {ProjectToken} from "../src/ProjectToken.sol";
import {ProjectVestingVault} from "../src/ProjectVestingVault.sol";
import {GovernanceVotesFixture} from "./fixtures/GovernanceVotesFixture.sol";
import {ProtocolGovernor} from "../src/ProtocolGovernor.sol";
import {SandboxGovernanceBootstrap} from "../src/SandboxGovernanceBootstrap.sol";
import {SandboxGovernanceConfig} from "../src/SandboxGovernanceConfig.sol";
import {TimelockedProtocolGovernor} from "../src/TimelockedProtocolGovernor.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";

/// @notice One focused in-process EVM dry run. Addresses/times are local fixtures, never live wallet assignments.
interface ReadinessVm {
    function expectRevert() external;
}

contract Phase5SepoliaReadinessTest is TestBase {
    GovernanceVm internal constant gvm = GovernanceVm(address(vm));
    address internal constant B = address(0xB0B);
    address internal constant V = address(0xCA401);

    ProjectToken token;
    ProjectVestingVault vault;
    GovernanceVotesFixture votes;
    ProtocolGovernor voting;
    SandboxGovernanceBootstrap boot;
    TimelockedProtocolGovernor gov;
    TimelockController timelock;
    SandboxGovernanceConfig config;

    function testApprovedSandboxAcceptanceDryRun() public {
        gvm.roll(100);
        uint64 t0 = 1_000_000;
        vm.warp(t0);
        token = new ProjectToken("P510 Test Project", "CLM", 10000 ether, address(this));
        vault = new ProjectVestingVault(token, B, 1000 ether, t0 + 4 hours, t0 + 5 hours, t0 + 8 hours);
        assertEq(token.totalSupply(), 10000 ether);
        assertEq(vault.beneficiary(), B);
        token.approve(address(vault), 1000 ether);
        vault.fund();
        assertTrue(vault.funded());
        assertEq(token.allowance(address(this), address(vault)), 0);
        assertEq(token.balanceOf(address(vault)), 1000 ether);
        vm.expectRevert(ProjectVestingVault.AlreadyFunded.selector);
        vault.fund();
        address[] memory holders = new address[](2);
        holders[0] = address(this);
        holders[1] = V;
        uint256[] memory balances = new uint256[](2);
        balances[0] = 600 ether;
        balances[1] = 400 ether;
        votes = new GovernanceVotesFixture(holders, balances);
        voting = new ProtocolGovernor(IVotes(address(votes)), 1, 20, 1 ether, 4);
        boot = new SandboxGovernanceBootstrap(IVotes(address(votes)), 1, 20, 1 ether, 4, 3600);
        gov = boot.governor();
        timelock = boot.timelock();
        config = boot.config();
        assertEq(gov.votingDelay(), 1);
        assertEq(gov.votingPeriod(), 20);
        assertEq(gov.proposalThreshold(), 1 ether);
        assertEq(voting.proposalThreshold(), 1 ether);
        assertEq(timelock.getMinDelay(), 3600);
        assertEq(config.displayPageSize(), 20);
        assertEq(config.timelock(), address(timelock));
        bytes32[4] memory roles = [
            timelock.PROPOSER_ROLE(), timelock.EXECUTOR_ROLE(), timelock.CANCELLER_ROLE(), timelock.DEFAULT_ADMIN_ROLE()
        ];
        address[5] memory denied = [address(this), B, V, address(boot), address(0)];
        for (uint256 i; i < roles.length; ++i) {
            for (uint256 j; j < denied.length; ++j) {
                assertTrue(!timelock.hasRole(roles[i], denied[j]));
            }
            assertTrue(timelock.hasRole(roles[i], i == 3 ? address(timelock) : address(gov)));
        }
        assertTrue(!timelock.hasRole(timelock.DEFAULT_ADMIN_ROLE(), address(gov)));
        votes.delegate(address(this));
        vm.prank(V);
        votes.delegate(V);
        gvm.roll(101);
        address[] memory targets = new address[](1);
        uint256[] memory values = new uint256[](1);
        bytes[] memory data = new bytes[](1);
        targets[0] = address(config);
        data[0] = abi.encodeCall(config.setDisplayPageSize, (30));
        string memory description = "P510 local sandbox only";
        uint256 id = gov.propose(targets, values, data, description);
        gvm.roll(gov.proposalSnapshot(id) + 1);
        assertEq(gov.castVote(id, 1), 600 ether);
        vm.prank(V);
        assertEq(gov.castVote(id, 0), 400 ether);
        assertEq(gov.quorum(gov.proposalSnapshot(id)), 40 ether);
        gvm.roll(gov.proposalDeadline(id) + 1);
        assertEq(uint256(gov.state(id)), uint256(IGovernor.ProposalState.Succeeded));
        gov.queue(targets, values, data, keccak256(bytes(description)));
        ReadinessVm(address(vm)).expectRevert();
        gov.execute(targets, values, data, keccak256(bytes(description)));
        vm.warp(uint256(t0) + 3601);
        gov.execute(targets, values, data, keccak256(bytes(description)));
        assertEq(config.displayPageSize(), 30);
        assertEq(uint256(gov.state(id)), uint256(IGovernor.ProposalState.Executed));
        // No token/vesting/admin/allowance call can be proposed through the restricted Governor.
        targets[0] = address(token);
        data[0] = abi.encodeCall(token.approve, (V, 1 ether));
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny financial target");
        targets[0] = address(timelock);
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny self admin");
        targets[0] = address(vault);
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny vesting target");
        vm.expectRevert(
            abi.encodeWithSelector(SandboxGovernanceConfig.UnauthorizedConfigCaller.selector, address(this))
        );
        config.setDisplayPageSize(90);
        targets[0] = address(config);
        data[0] = abi.encodeCall(config.setDisplayPageSize, (101));
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny out of bounds");
        data[0] = abi.encodeCall(config.setDisplayPageSize, (30));
        values[0] = 1;
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny native value");
        targets = new address[](2);
        values = new uint256[](2);
        data = new bytes[](2);
        targets[0] = address(config);
        targets[1] = address(config);
        data[0] = abi.encodeCall(config.setDisplayPageSize, (30));
        data[1] = data[0];
        vm.expectRevert(TimelockedProtocolGovernor.InvalidSandboxOperation.selector);
        gov.propose(targets, values, data, "deny batch bypass");
        ReadinessVm(address(vm)).expectRevert();
        timelock.grantRole(roles[1], address(this));
        (bool minted,) = address(token).call(abi.encodeWithSignature("mint(address,uint256)", V, 1 ether));
        assertTrue(!minted);
        assertEq(token.allowance(address(this), V), 0);
        assertEq(token.totalSupply(), 10000 ether);
        vm.warp(t0 + 5 hours);
        vault.claim();
        assertEq(token.balanceOf(B), 250 ether);
        assertEq(vault.released(), 250 ether);
        vm.warp(t0 + 8 hours);
        vm.prank(V);
        vault.claim();
        assertEq(token.balanceOf(B), 1000 ether);
        assertEq(vault.released(), 1000 ether);
        assertEq(token.balanceOf(address(vault)), 0);
        assertEq(token.totalSupply(), 10000 ether);
    }
}
