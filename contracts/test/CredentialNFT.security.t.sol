// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {Phase3ProjectFixture} from "./fixtures/Phase3ProjectFixture.sol";
import {
    FakeCoordinator,
    FakeEscrow,
    FakeRegistry,
    NonReceiverCreator,
    ReentrantCreator,
    ReentrantEscrow
} from "./mocks/CredentialBindingMocks.sol";
import {CredentialNFT} from "../src/CredentialNFT.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

contract CredentialNFTSecurityTest is Phase3ProjectFixture {
    Stack internal s;
    CredentialNFT internal credential;

    // Separate instance wired to fakes, for binding paths a genuine Registry can never produce.
    FakeRegistry internal fakeRegistry;
    FakeCoordinator internal fakeCoordinator;
    CredentialNFT internal fakeCredential;
    address internal constant FAKE_CREATOR = address(0xFC);

    function setUp() public {
        vm.warp(1000);
        _deployToken();
        s = _deployStack();
        credential = new CredentialNFT(s.coordinator);
        fakeRegistry = new FakeRegistry();
        fakeCoordinator = new FakeCoordinator(address(fakeRegistry));
        fakeCredential = new CredentialNFT(ReviewCoordinator(address(fakeCoordinator)));
    }

    function _fakeCompleted(bytes32 id) internal returns (FakeEscrow escrow) {
        escrow = new FakeEscrow();
        escrow.configure(address(fakeCoordinator), FAKE_CREATOR, MilestoneEscrow.ProjectState.Completed, 100e6, 1);
        fakeRegistry.set(id, FAKE_CREATOR, address(escrow), id);
    }

    // --- reentrancy -----------------------------------------------------------------------------------

    function testContractCreatorReceiverHookNeverRunsSoItCannotReenter() public {
        ReentrantCreator creator = new ReentrantCreator();
        _fund(address(creator));
        (bytes32 id,) = _completedProject(s, address(creator), "contract-creator", 1);
        creator.arm(credential, id);

        uint256 tokenId = credential.issue(id);
        assertEq(credential.ownerOf(tokenId), address(creator));
        assertEq(credential.balanceOf(address(creator)), 1);
        assertEq(creator.hookCalls(), 0); // _mint, not _safeMint: no onERC721Received callback at all
    }

    function testContractCreatorWithoutReceiverHookStillReceivesCredential() public {
        NonReceiverCreator creator = new NonReceiverCreator();
        _fund(address(creator));
        (bytes32 id,) = _completedProject(s, address(creator), "no-receiver", 1);
        uint256 tokenId = credential.issue(id);
        assertEq(credential.ownerOf(tokenId), address(creator));
    }

    function testReentryFromEscrowGetterCannotMintUnderStaticcall() public {
        bytes32 otherId = keccak256("other");
        _fakeCompleted(otherId);
        bytes32 id = keccak256("reentrant");
        ReentrantEscrow escrow = new ReentrantEscrow();
        escrow.configure(address(fakeCoordinator), FAKE_CREATOR, MilestoneEscrow.ProjectState.Completed, 100e6, 1);
        escrow.arm(fakeCredential, otherId);
        fakeRegistry.set(id, FAKE_CREATOR, address(escrow), id);

        uint256 tokenId = fakeCredential.issue(id);
        assertEq(fakeCredential.credentialOf(tokenId).fundingGoal, 100e6); // nested issue failed (else 999)
        assertTrue(!fakeCredential.isIssued(otherId));
        assertEq(fakeCredential.balanceOf(FAKE_CREATOR), 1);

        // The other project is still issuable normally afterwards.
        fakeCredential.issue(otherId);
        assertEq(fakeCredential.balanceOf(FAKE_CREATOR), 2);
    }

    // --- binding checks a genuine Registry cannot violate ---------------------------------------------------

    function testRegistryBackReferenceMismatchReverts() public {
        bytes32 id = keccak256("backref");
        FakeEscrow escrow = _fakeCompleted(id);
        fakeRegistry.set(id, FAKE_CREATOR, address(escrow), keccak256("someone else"));
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.RegistryBindingMismatch.selector, id));
        fakeCredential.issue(id);
    }

    function testEscrowCreatorMismatchReverts() public {
        bytes32 id = keccak256("creator");
        FakeEscrow escrow = _fakeCompleted(id);
        escrow.configure(address(fakeCoordinator), address(0xBAD), MilestoneEscrow.ProjectState.Completed, 100e6, 1);
        vm.expectRevert(
            abi.encodeWithSelector(CredentialNFT.CreatorMismatch.selector, id, FAKE_CREATOR, address(0xBAD))
        );
        fakeCredential.issue(id);
    }

    function testEscrowReviewerAndStateAreCheckedOnFakeBindingsToo() public {
        bytes32 id = keccak256("reviewer");
        FakeEscrow escrow = _fakeCompleted(id);
        escrow.configure(address(0xE0A), FAKE_CREATOR, MilestoneEscrow.ProjectState.Completed, 100e6, 1);
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.ReviewerNotCoordinator.selector, id, address(0xE0A)));
        fakeCredential.issue(id);

        escrow.configure(address(fakeCoordinator), FAKE_CREATOR, MilestoneEscrow.ProjectState.Refundable, 100e6, 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                CredentialNFT.ProjectNotCompleted.selector, id, MilestoneEscrow.ProjectState.Refundable
            )
        );
        fakeCredential.issue(id);
    }

    function testOversizedFundingGoalFailsClosed() public {
        bytes32 id = keccak256("oversized");
        FakeEscrow escrow = _fakeCompleted(id);
        uint256 tooLarge = uint256(type(uint128).max) + 1;
        escrow.configure(address(fakeCoordinator), FAKE_CREATOR, MilestoneEscrow.ProjectState.Completed, tooLarge, 1);
        vm.expectRevert(abi.encodeWithSelector(SafeCast.SafeCastOverflowedUintDowncast.selector, 128, tooLarge));
        fakeCredential.issue(id);
    }

    // --- construction ---------------------------------------------------------------------------------

    /// @dev try/catch instead of expectRevert: with forge 1.8.4, expectRevert before `new` ends the test at the
    /// first expected revert, which would silently skip the second case.
    function _assertConstructorReverts(address coordinatorAddress) internal {
        bytes memory expected = abi.encodeWithSelector(CredentialNFT.InvalidCoordinator.selector);
        try new CredentialNFT(ReviewCoordinator(coordinatorAddress)) returns (CredentialNFT) {
            revert("constructor accepted an invalid coordinator");
        } catch (bytes memory reason) {
            assertEq(keccak256(reason), keccak256(expected));
        }
    }

    function testConstructorRejectsCodelessCoordinatorOrRegistry() public {
        _assertConstructorReverts(address(0xC0DE)); // coordinator without code
        FakeCoordinator pointsAtEOA = new FakeCoordinator(address(0xEEEE));
        _assertConstructorReverts(address(pointsAtEOA)); // coordinator whose registry has no code
        assertTrue(address(new CredentialNFT(s.coordinator)).code.length != 0); // and the genuine one works
    }
}
