// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {Phase3ProjectFixture} from "./fixtures/Phase3ProjectFixture.sol";
import {CredentialNFT} from "../src/CredentialNFT.sol";
import {IERC5192} from "../src/interfaces/IERC5192.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {IERC721Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface CredentialVm {
    function roll(uint256 blockNumber) external;
}

contract CredentialNFTTest is Phase3ProjectFixture {
    CredentialVm internal constant credentialVm = CredentialVm(address(vm));
    address internal constant CREATOR = address(0xC1);
    address internal constant STRANGER = address(0xBEEF);

    Stack internal s;
    CredentialNFT internal credential;
    Stack internal other; // an independent second Registry + Coordinator
    CredentialNFT internal otherCredential;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Locked(uint256 tokenId);
    event CredentialIssued(
        uint256 indexed tokenId,
        bytes32 indexed projectId,
        address indexed creator,
        address escrow,
        uint256 fundingGoal,
        uint256 milestoneCount,
        uint256 issuedAtBlock
    );

    function setUp() public {
        vm.warp(1000);
        _deployToken();
        s = _deployStack();
        credential = new CredentialNFT(s.coordinator);
        other = _deployStack();
        otherCredential = new CredentialNFT(other.coordinator);
        _fund(CREATOR);
    }

    function _expectedURI(CredentialNFT target, uint256 tokenId) internal view returns (string memory) {
        CredentialNFT.Credential memory c = target.credentialOf(tokenId);
        return string.concat(
            string.concat(
                'data:application/json;utf8,{"name":"TrustLaunch Project Completion","description":"',
                "Proves this project completed its full on-chain milestone lifecycle in the TrustLaunch Phase 3 ",
                "Registry. It does not prove quality: check fundingGoal (raw units, 6 decimals) and milestoneCount ",
                'for scale.","registry":"',
                Strings.toHexString(address(target.registry())),
                '","projectId":"',
                Strings.toHexString(uint256(c.projectId), 32),
                '","escrow":"',
                Strings.toHexString(c.escrow)
            ),
            '","creator":"',
            Strings.toHexString(c.creator),
            '","fundingGoal":"',
            Strings.toString(c.fundingGoal),
            '","milestoneCount":"',
            Strings.toString(c.milestoneCount),
            '","issuedAtBlock":"',
            Strings.toString(c.issuedAtBlock),
            '"}'
        );
    }

    function _notCompleted(bytes32 id, MilestoneEscrow.ProjectState state) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(CredentialNFT.ProjectNotCompleted.selector, id, state);
    }

    // --- construction -----------------------------------------------------------------------------------

    function testConstructorDerivesRegistryFromCoordinator() public view {
        assertEq(address(credential.coordinator()), address(s.coordinator));
        assertEq(address(credential.registry()), address(s.registry));
        assertEq(address(credential.registry()), address(s.coordinator.registry()));
        assertEq(keccak256(bytes(credential.name())), keccak256("TrustLaunch Project Completion"));
        assertEq(keccak256(bytes(credential.symbol())), keccak256("TLPC"));
    }

    // --- happy path -------------------------------------------------------------------------------------

    function testIssueCompletedProjectMintsLockedCredentialToCreator() public {
        (bytes32 id, MilestoneEscrow e) = _completedProject(s, CREATOR, "two-milestones", 2);
        uint256 expectedId = uint256(keccak256(abi.encode(block.chainid, address(s.registry), id)));
        assertEq(credential.tokenIdFor(id), expectedId);
        assertTrue(!credential.isIssued(id));

        credentialVm.roll(4242);
        vm.expectEmit(true, true, true, true, address(credential));
        emit Transfer(address(0), CREATOR, expectedId);
        vm.expectEmit(true, true, true, true, address(credential));
        emit Locked(expectedId);
        vm.expectEmit(true, true, true, true, address(credential));
        emit CredentialIssued(expectedId, id, CREATOR, address(e), 200e6, 2, 4242);
        vm.prank(STRANGER); // Anyone may pay gas; the recipient is always the registry's creator.
        uint256 tokenId = credential.issue(id);

        assertEq(tokenId, expectedId);
        assertEq(credential.ownerOf(tokenId), CREATOR);
        assertEq(credential.balanceOf(CREATOR), 1);
        assertEq(credential.balanceOf(STRANGER), 0);
        assertTrue(credential.locked(tokenId));
        assertTrue(credential.isIssued(id));

        CredentialNFT.Credential memory c = credential.credentialOf(tokenId);
        assertEq(c.projectId, id);
        assertEq(c.escrow, address(e));
        assertEq(c.creator, CREATOR);
        assertEq(c.fundingGoal, 200e6);
        assertEq(c.milestoneCount, 2);
        assertEq(c.issuedAtBlock, 4242);

        string memory uri = credential.tokenURI(tokenId);
        assertEq(keccak256(bytes(uri)), keccak256(bytes(_expectedURI(credential, tokenId))));
        // Spot-check that the literal values, not just the format, are in the JSON.
        assertTrue(_contains(uri, '"fundingGoal":"200000000"'));
        assertTrue(_contains(uri, '"milestoneCount":"2"'));
        assertTrue(_contains(uri, '"issuedAtBlock":"4242"'));
        assertTrue(_contains(uri, string.concat('"creator":"', Strings.toHexString(CREATOR), '"')));
    }

    function testDeployerHasNoPrivilegeAndCreatorReceivesEvenWhenDeployerCalls() public {
        (bytes32 id,) = _completedProject(s, CREATOR, "deployer-call", 1);
        uint256 tokenId = credential.issue(id); // address(this) deployed the credential
        assertEq(credential.ownerOf(tokenId), CREATOR);
        assertEq(credential.balanceOf(address(this)), 0);
    }

    // --- negative: state ----------------------------------------------------------------------------------

    function testIssueRevertsWhileFunding() public {
        (bytes32 id,) = _create(s, CREATOR, "still-funding", address(s.coordinator), 1, true);
        vm.expectRevert(_notCompleted(id, MilestoneEscrow.ProjectState.Funding));
        credential.issue(id);
    }

    function testIssueRevertsWhileActiveEvenAfterAMilestoneIsReleased() public {
        (bytes32 id, MilestoneEscrow e) = _create(s, CREATOR, "still-active", address(s.coordinator), 2, true);
        _activate(e);
        vm.expectRevert(_notCompleted(id, MilestoneEscrow.ProjectState.Active));
        credential.issue(id);

        _stake(s);
        _approveViaCoordinator(s, id, e, CREATOR, 0);
        assertEq(uint256(e.getMilestone(0).state), uint256(MilestoneEscrow.MilestoneState.Released));
        vm.expectRevert(_notCompleted(id, MilestoneEscrow.ProjectState.Active));
        credential.issue(id);
    }

    function testIssueRevertsWhenRefundableAfterPartialRelease() public {
        (bytes32 id, MilestoneEscrow e) = _create(s, CREATOR, "partial-then-refund", address(s.coordinator), 2, true);
        _activate(e);
        _stake(s);
        _approveViaCoordinator(s, id, e, CREATOR, 0);
        vm.warp(e.getMilestone(1).submissionDeadline + 1);
        e.processMilestoneTimeout(1);
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Refundable));
        assertEq(e.totalReleaseCredited(), 100e6); // partial success: one milestone was released
        vm.expectRevert(_notCompleted(id, MilestoneEscrow.ProjectState.Refundable));
        credential.issue(id);
    }

    function testIssueRevertsWhenFundingFailed() public {
        (bytes32 id, MilestoneEscrow e) = _create(s, CREATOR, "funding-failed", address(s.coordinator), 1, true);
        vm.warp(e.fundingDeadline() + 1);
        e.triggerFundingRefund();
        vm.expectRevert(_notCompleted(id, MilestoneEscrow.ProjectState.Refundable));
        credential.issue(id);
    }

    // --- negative: identity and binding -------------------------------------------------------------------

    function testDoubleIssueRevertsFromERC721Mint() public {
        (bytes32 id,) = _completedProject(s, CREATOR, "double-issue", 1);
        credential.issue(id);
        vm.expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721InvalidSender.selector, address(0)));
        vm.prank(STRANGER);
        credential.issue(id);
        assertEq(credential.balanceOf(CREATOR), 1);
    }

    function testIssueRevertsForCompletedProjectWithEOAReviewer() public {
        address eoaReviewer = address(0xE0A);
        (bytes32 id, MilestoneEscrow e) = _create(s, CREATOR, "eoa-reviewer", eoaReviewer, 1, false);
        _activate(e); // EOA reviewer has no enrollment binding
        vm.prank(CREATOR);
        e.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        vm.prank(eoaReviewer);
        e.approveMilestone(0);
        e.finalizeMilestone(0);
        assertEq(uint256(e.projectState()), uint256(MilestoneEscrow.ProjectState.Completed));

        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.ReviewerNotCoordinator.selector, id, eoaReviewer));
        credential.issue(id);
    }

    function testIssueRevertsForUnknownProject() public {
        bytes32 id = keccak256("not registered");
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.UnknownProject.selector, id));
        credential.issue(id);
    }

    function testSameProjectIdInTwoRegistriesGetsDistinctTokenIds() public {
        // Same creator and slug give the same projectId value in both registries.
        (bytes32 id,) = _completedProject(s, CREATOR, "same-slug", 1);
        (bytes32 otherId,) = _completedProject(other, CREATOR, "same-slug", 1);
        assertEq(id, otherId);

        uint256 tokenId = credential.issue(id);
        uint256 otherTokenId = otherCredential.issue(otherId);
        assertTrue(tokenId != otherTokenId);
        assertEq(credential.credentialOf(tokenId).escrow, address(s.registry.getProject(id).escrow));
        assertEq(otherCredential.credentialOf(otherTokenId).escrow, address(other.registry.getProject(id).escrow));

        // A project that exists only in the other registry is unknown to this credential.
        (bytes32 onlyOther,) = _completedProject(other, CREATOR, "only-other", 1);
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.UnknownProject.selector, onlyOther));
        credential.issue(onlyOther);
    }

    function testFuzzTokenIdBindsRegistry(bytes32 projectId) public view {
        uint256 a = credential.tokenIdFor(projectId);
        uint256 b = otherCredential.tokenIdFor(projectId);
        assertTrue(a != b);
        assertEq(a, uint256(keccak256(abi.encode(block.chainid, address(s.registry), projectId))));
        assertEq(b, uint256(keccak256(abi.encode(block.chainid, address(other.registry), projectId))));
    }

    // --- non-transferability ------------------------------------------------------------------------------

    function _assertAllMovesRevert(address caller, address to, uint256 tokenId) internal {
        bytes memory err = abi.encodeWithSelector(CredentialNFT.CredentialNonTransferable.selector);
        vm.expectRevert(err);
        vm.prank(caller);
        credential.transferFrom(CREATOR, to, tokenId);
        vm.expectRevert(err);
        vm.prank(caller);
        credential.safeTransferFrom(CREATOR, to, tokenId);
        vm.expectRevert(err);
        vm.prank(caller);
        credential.safeTransferFrom(CREATOR, to, tokenId, "data");
        vm.expectRevert(err);
        vm.prank(caller);
        credential.approve(to, tokenId);
        vm.expectRevert(err);
        vm.prank(caller);
        credential.setApprovalForAll(to, true);
    }

    function testTransfersAndApprovalsRevertForOwnerStrangerAndDeployer() public {
        (bytes32 id,) = _completedProject(s, CREATOR, "soulbound", 1);
        uint256 tokenId = credential.issue(id);
        _assertAllMovesRevert(CREATOR, STRANGER, tokenId);
        _assertAllMovesRevert(STRANGER, STRANGER, tokenId);
        _assertAllMovesRevert(address(this), address(this), tokenId);
        _assertAllMovesRevert(CREATOR, STRANGER, tokenId + 1); // also for a token that does not exist
        assertEq(credential.ownerOf(tokenId), CREATOR);
        assertEq(credential.getApproved(tokenId), address(0));
        assertTrue(!credential.isApprovedForAll(CREATOR, STRANGER));
    }

    function testFuzzTransferAndApprovalPathsRevertForAnyCaller(address caller, address to) public {
        vm.assume(caller != address(vm));
        (bytes32 id,) = _completedProject(s, CREATOR, "fuzz-soulbound", 1);
        uint256 tokenId = credential.issue(id);
        _assertAllMovesRevert(caller, to, tokenId);
        assertEq(credential.ownerOf(tokenId), CREATOR);
    }

    // --- ERC-5192, ERC-165 and views ----------------------------------------------------------------------

    function testSupportsInterfaces() public view {
        assertEq(uint256(uint32(type(IERC5192).interfaceId)), uint256(uint32(bytes4(0xb45a3c0e))));
        assertTrue(credential.supportsInterface(0xb45a3c0e)); // ERC-5192
        assertTrue(credential.supportsInterface(0x80ac58cd)); // ERC-721
        assertTrue(credential.supportsInterface(0x5b5e139f)); // ERC-721 Metadata
        assertTrue(credential.supportsInterface(0x01ffc9a7)); // ERC-165
        assertTrue(!credential.supportsInterface(0xffffffff));
    }

    function testViewsRevertForMissingToken() public {
        uint256 missing = credential.tokenIdFor(keccak256("missing"));
        bytes memory err = abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, missing);
        vm.expectRevert(err);
        credential.locked(missing);
        vm.expectRevert(err);
        credential.credentialOf(missing);
        vm.expectRevert(err);
        credential.tokenURI(missing);
        assertTrue(!credential.isIssued(keccak256("missing")));
    }

    function _contains(string memory haystack, string memory needle) internal pure returns (bool) {
        bytes memory h = bytes(haystack);
        bytes memory n = bytes(needle);
        if (n.length > h.length) return false;
        for (uint256 i; i <= h.length - n.length; ++i) {
            bool found = true;
            for (uint256 j; j < n.length; ++j) {
                if (h[i + j] != n[j]) {
                    found = false;
                    break;
                }
            }
            if (found) return true;
        }
        return false;
    }
}
