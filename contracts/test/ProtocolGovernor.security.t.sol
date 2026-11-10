// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {GovernanceTestBase} from "./ProtocolGovernor.t.sol";
import {ProtocolGovernor} from "../src/ProtocolGovernor.sol";
import {ProjectToken} from "../src/ProjectToken.sol";
import {ProjectVestingVault} from "../src/ProjectVestingVault.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20 as LegacyIERC20} from "../src/interfaces/IERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";

/// @dev Permissionless target: if a Governor call escaped the deny-all policy, this would visibly change.
contract GovernanceCallProbe {
    uint256 public calls;

    function poke() external payable {
        ++calls;
    }
}

/// @dev TEST ONLY: deterministic ERC-1271 attestation, no private key or real wallet signing.
contract LocalVoteAttestationFixture {
    bytes32 public expectedHash;

    function allowDigest(bytes32 digest) external {
        expectedHash = digest;
    }

    function isValidSignature(bytes32 digest, bytes calldata signature) external view returns (bytes4) {
        return digest == expectedHash && keccak256(signature) == keccak256("LOCAL TEST ATTESTATION")
            ? bytes4(0x1626ba7e)
            : bytes4(0xffffffff);
    }
}

contract GovernanceInternalPathsHarness is ProtocolGovernor {
    constructor(IVotes asset) ProtocolGovernor(asset, 1, 20, 0, 4) {}

    function tryInternalExecute(address target, bytes memory data) external pure {
        address[] memory targets = new address[](1);
        targets[0] = target;
        bytes[] memory payloads = new bytes[](1);
        payloads[0] = data;
        _executeOperations(0, targets, new uint256[](1), payloads, bytes32(0));
    }

    function tryInternalQueue() external pure {
        _queueOperations(0, new address[](0), new uint256[](0), new bytes[](0), bytes32(0));
    }
}

contract ProtocolGovernorSecurityTest is GovernanceTestBase {
    function _attestationDigest(uint256 id, address voter, bool extended) internal view returns (bytes32) {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(governor.name())),
                keccak256(bytes(governor.version())),
                block.chainid,
                address(governor)
            )
        );
        bytes32 ballot = extended
            ? keccak256(
                abi.encode(
                    governor.EXTENDED_BALLOT_TYPEHASH(),
                    id,
                    uint8(1),
                    voter,
                    governor.nonces(voter),
                    keccak256("reason"),
                    keccak256(hex"")
                )
            )
            : keccak256(abi.encode(governor.BALLOT_TYPEHASH(), id, uint8(1), voter, governor.nonces(voter)));
        return keccak256(abi.encodePacked(hex"1901", domain, ballot));
    }

    function testInvalidSignedVoteCannotImpersonateHolderOrConsumeNonce() public {
        uint256 id = _propose(governor, "invalid signature");
        _activate(governor, id);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInvalidSignature.selector, ALICE));
        governor.castVoteBySig(id, 1, ALICE, hex"");
        assertEq(governor.nonces(ALICE), 0);
        assertTrue(!governor.hasVoted(id, ALICE));
    }

    function testERC1271VoteNonceAndBothSignaturePathsCannotDoubleCount() public {
        LocalVoteAttestationFixture voter = new LocalVoteAttestationFixture();
        vm.prank(ALICE);
        votes.transfer(address(voter), 100 * UNIT);
        _delegate(votes, address(voter), address(voter));
        uint256 id = _propose(governor, "contract voter");
        _activate(governor, id);
        voter.allowDigest(_attestationDigest(id, address(voter), false));
        governor.castVoteBySig(id, 1, address(voter), bytes("LOCAL TEST ATTESTATION"));
        assertEq(governor.nonces(address(voter)), 1);
        (, uint256 forVotes,) = governor.proposalVotes(id);
        assertEq(forVotes, 100 * UNIT);
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorInvalidSignature.selector, address(voter)));
        governor.castVoteBySig(id, 1, address(voter), bytes("LOCAL TEST ATTESTATION")); // Old nonce/digest.
        voter.allowDigest(_attestationDigest(id, address(voter), true));
        vm.expectRevert(abi.encodeWithSelector(IGovernor.GovernorAlreadyCastVote.selector, address(voter)));
        governor.castVoteWithReasonAndParamsBySig(
            id, 1, address(voter), "reason", hex"", bytes("LOCAL TEST ATTESTATION")
        );
        assertEq(governor.nonces(address(voter)), 1); // Duplicate attempt rolls back nonce consumption.
        (, forVotes,) = governor.proposalVotes(id);
        assertEq(forVotes, 100 * UNIT);
    }

    function testSucceededProposalCannotExecuteQueueOrReplay() public {
        GovernanceCallProbe probe = new GovernanceCallProbe();
        (address[] memory targets, uint256[] memory values, bytes[] memory data) =
            _payload(address(probe), abi.encodeCall(probe.poke, ()));
        uint256 id = governor.propose(targets, values, data, "successful vote is not execution authority");
        _activate(governor, id);
        _vote(governor, id, ALICE, 1);
        _finish(governor, id);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Succeeded));
        for (uint256 i; i < 2; ++i) {
            vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
            governor.execute(targets, values, data, keccak256("successful vote is not execution authority"));
        }
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.queue(targets, values, data, keccak256("successful vote is not execution authority"));
        assertEq(probe.calls(), 0);
        assertEq(governor.proposalEta(id), 0);
        assertEq(uint256(governor.state(id)), uint256(IGovernor.ProposalState.Succeeded));
    }

    function testRelayInternalExecuteAndInternalQueueCannotBypassDenial() public {
        GovernanceCallProbe probe = new GovernanceCallProbe();
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(address(probe), 0, abi.encodeCall(probe.poke, ()));
        vm.prank(address(governor)); // Even an executor identity cannot open onlyGovernance/relay.
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(address(probe), 0, abi.encodeCall(probe.poke, ()));
        GovernanceInternalPathsHarness harness = new GovernanceInternalPathsHarness(IVotes(address(votes)));
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        harness.tryInternalExecute(address(probe), abi.encodeCall(probe.poke, ()));
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        harness.tryInternalQueue();
        assertEq(probe.calls(), 0);
    }

    function testSettingsAndQuorumCannotMutateEvenUsingGovernorIdentity() public {
        bytes[] memory calls = new bytes[](4);
        calls[0] = abi.encodeCall(governor.setVotingDelay, (2));
        calls[1] = abi.encodeCall(governor.setVotingPeriod, (30));
        calls[2] = abi.encodeCall(governor.setProposalThreshold, (999));
        calls[3] = abi.encodeCall(governor.updateQuorumNumerator, (99));
        for (uint256 i; i < calls.length; ++i) {
            vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
            (bool ok,) = address(governor).call(calls[i]);
            require(ok, "expectRevert consumes revert");
            vm.prank(address(governor));
            vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
            (ok,) = address(governor).call(calls[i]);
            require(ok, "expectRevert consumes revert");
        }
        assertEq(governor.votingDelay(), 1);
        assertEq(governor.votingPeriod(), 20);
        assertEq(governor.proposalThreshold(), 0);
        assertEq(governor.quorumNumerator(), 4);
    }

    function testProjectUtilityTokenOwnershipCreatesNoProtocolVotes() public {
        ProjectToken utility = new ProjectToken("Utility fixture", "UTIL", 1_000_000 * UNIT, ZERO_POWER);
        vm.prank(ZERO_POWER);
        utility.delegate(ZERO_POWER);
        _roll();
        uint256 id = _propose(governor, "separate voting asset");
        _activate(governor, id);
        assertEq(utility.getVotes(ZERO_POWER), 1_000_000 * UNIT);
        assertEq(governor.getVotes(ZERO_POWER, governor.proposalSnapshot(id)), 0);
        assertEq(_vote(governor, id, ZERO_POWER, 1), 0);
        assertEq(address(governor.token()), address(votes));
        assertTrue(address(governor.token()) != address(utility));
    }

    function testMaliciousBatchCannotChangeEscrowVestingOrAssetCustody() public {
        uint256 goal = 1_000e6;
        MockUSDC funding = new MockUSDC(goal);
        MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](1);
        milestones[0] = MilestoneEscrow.MilestoneInput(goal, uint64(block.timestamp + 30 days), keccak256("legacy"));
        MilestoneEscrow escrow = new MilestoneEscrow(
            LegacyIERC20(address(funding)),
            BOB,
            CAROL,
            goal,
            uint64(block.timestamp + 1 days),
            1 days,
            1 days,
            milestones
        );
        funding.approve(address(escrow), goal);
        escrow.contribute(goal);
        ProjectToken utility = new ProjectToken("Vesting asset fixture", "VEST", 1000 * UNIT, address(this));
        uint64 start = uint64(block.timestamp + 100);
        ProjectVestingVault vault =
            new ProjectVestingVault(IERC20(address(utility)), DAVE, 100 * UNIT, start, start, start + 100);
        utility.approve(address(vault), 100 * UNIT);
        vault.fund();
        GovernanceCallProbe probe = new GovernanceCallProbe();
        address[] memory targets = new address[](6);
        uint256[] memory values = new uint256[](6);
        bytes[] memory data = new bytes[](6);
        targets[0] = address(probe);
        data[0] = abi.encodeCall(probe.poke, ());
        targets[1] = address(escrow);
        data[1] = abi.encodeCall(escrow.withdrawReleasedFunds, ());
        targets[2] = address(funding);
        data[2] = abi.encodeCall(funding.transferFrom, (address(escrow), ALICE, goal));
        targets[3] = address(vault);
        data[3] = abi.encodeCall(vault.claim, ());
        targets[4] = address(utility);
        data[4] = abi.encodeCall(utility.transferFrom, (address(vault), ALICE, 100 * UNIT));
        targets[5] = address(governor);
        data[5] = abi.encodeCall(governor.relay, (address(funding), 0, data[2]));
        uint256 id = governor.propose(targets, values, data, "LOCAL malicious batch must stay inert");
        _activate(governor, id);
        _vote(governor, id, ALICE, 1);
        _finish(governor, id);
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.execute(targets, values, data, keccak256("LOCAL malicious batch must stay inert"));
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(address(escrow), 0, data[1]);
        assertEq(probe.calls(), 0);
        assertEq(funding.balanceOf(address(escrow)), goal);
        assertEq(escrow.totalContributed(), goal);
        assertEq(escrow.contributions(address(this)), goal);
        assertEq(escrow.totalReleaseCredited(), 0);
        assertEq(escrow.totalCreatorWithdrawn(), 0);
        assertEq(escrow.totalRefunded(), 0);
        assertEq(escrow.creator(), BOB);
        assertEq(escrow.reviewer(), CAROL);
        assertEq(funding.allowance(address(escrow), address(governor)), 0);
        assertEq(utility.balanceOf(address(vault)), 100 * UNIT);
        assertEq(vault.released(), 0);
        assertEq(vault.beneficiary(), DAVE);
        assertEq(utility.allowance(address(vault), address(governor)), 0);
        vm.warp(start + 100);
        vm.prank(ZERO_POWER);
        vault.claim(); // Normal permissionless claim remains intact, always to immutable beneficiary.
        assertEq(utility.balanceOf(DAVE), 100 * UNIT);
        assertEq(vault.released(), 100 * UNIT);
        assertEq(utility.balanceOf(ALICE), 0);
    }

    function testRoleEscalationAndAssetConfiscationCalldataCannotExecute() public {
        ProjectToken utility = new ProjectToken("Air drop fixture", "DROP", 100, address(governor));
        (address[] memory targets, uint256[] memory values, bytes[] memory data) =
            _payload(address(utility), abi.encodeCall(utility.transfer, (ALICE, 100)));
        uint256 id = governor.propose(targets, values, data, "cannot rescue or confiscate assets");
        _activate(governor, id);
        _vote(governor, id, ALICE, 1);
        _finish(governor, id);
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.execute(targets, values, data, keccak256("cannot rescue or confiscate assets"));
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(address(utility), 0, abi.encodeCall(utility.approve, (ALICE, type(uint256).max)));
        // No AccessControl or arbitrary fallback is exposed on the Governor.
        (bool ok,) = address(governor).call(abi.encodeWithSignature("grantRole(bytes32,address)", bytes32(0), ALICE));
        assertTrue(!ok);
        assertEq(utility.balanceOf(address(governor)), 100);
        assertEq(utility.allowance(address(governor), ALICE), 0);
        assertEq(utility.balanceOf(ALICE), 0);
    }

    function testNativeAndSafeNFTDepositsRejectedAndForcedBalanceCannotRelay() public {
        govVm.deal(address(this), 1 ether);
        (bool ok, bytes memory reason) = address(governor).call{value: 1}("");
        assertTrue(!ok);
        assertEq(
            keccak256(reason), keccak256(abi.encodeWithSelector(ProtocolGovernor.GovernanceDepositsDisabled.selector))
        );
        vm.expectRevert(ProtocolGovernor.GovernanceDepositsDisabled.selector);
        governor.onERC721Received(ALICE, ALICE, 1, hex"");
        vm.expectRevert(ProtocolGovernor.GovernanceDepositsDisabled.selector);
        governor.onERC1155Received(ALICE, ALICE, 1, 1, hex"");
        vm.expectRevert(ProtocolGovernor.GovernanceDepositsDisabled.selector);
        governor.onERC1155BatchReceived(ALICE, ALICE, new uint256[](0), new uint256[](0), hex"");
        govVm.deal(address(governor), 1 ether); // Models forced native balance; not a deposit success claim.
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(ALICE, 1 ether, hex"");
        assertEq(address(governor).balance, 1 ether);
    }

    function testFuzzArbitraryTargetSelectorAndValueCannotRelay(address target, uint256 value, bytes calldata data)
        public
    {
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.relay(target, value, data);
    }

    function testFuzzBatchCannotBypassExecutionDenial(
        address first,
        address second,
        bytes calldata firstData,
        bytes calldata secondData
    ) public {
        address[] memory targets = new address[](2);
        targets[0] = first;
        targets[1] = second;
        bytes[] memory data = new bytes[](2);
        data[0] = firstData;
        data[1] = secondData;
        vm.expectRevert(ProtocolGovernor.GovernanceExecutionDisabled.selector);
        governor.execute(targets, new uint256[](2), data, keccak256("any batch"));
    }
}
