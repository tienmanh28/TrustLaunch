// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {CredentialNFT} from "../../../src/v3/CredentialNFT.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IERC5192} from "../../../src/v3/interfaces/IERC5192.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {V3Base} from "../base/V3Base.sol";

interface VmJson {
    function parseJsonString(string calldata json, string calldata key) external pure returns (string memory);
    function toString(address value) external pure returns (string memory);
    function toString(bytes32 value) external pure returns (string memory);
    function chainId(uint256 value) external;
}

/// @notice A registry and a coordinator in one, with answers chosen by the test.
contract FakeBook {
    address public REGISTRY = address(this);
    address public COORDINATOR = address(this);
    mapping(bytes32 => address) public escrowOf;
    mapping(address => bytes32) public projectOf;

    function setRegistry(address value) external {
        REGISTRY = value;
    }

    function set(bytes32 id, address escrow, bytes32 back) external {
        escrowOf[id] = escrow;
        projectOf[escrow] = back;
    }
}

/// @notice The rows of CredentialNFT in spec 5.5. The spec says "as v2", so names of events and getters come from
/// the ABI of the contract and the rules from the text: soulbound, no admin, one token per completed project.
contract CredentialTest is V3Base {
    VmJson private constant json = VmJson(address(uint160(uint256(keccak256("hevm cheat code")))));

    bytes32 private id;
    MilestoneEscrow private escrow;

    function setUp() public {
        _deploy();
        _seats(8);
        _skip(7 days);
        (id, escrow) = _funded(_amounts(100e6, 200e6));
    }

    function _release(uint256 word) private {
        uint256 draw = _submit(id, escrow);
        _word(draw, word);
        _process();
        _decide(id, escrow, IReviewCoordinator.Decision.Approved);
        _skip(3 days + 1);
        escrow.finalize();
    }

    function _complete() private {
        // Two different seats, so that the second draw cannot hit one that is still busy.
        _release(_wordFor(0, 8));
        _release(_wordFor(1, 8));
    }

    function _issued() private returns (uint256 tokenId) {
        _complete();
        vm.prank(stranger);
        tokenId = credential.issue(id);
    }

    // ---------------------------------------------------------------- issue

    function test_issue() public {
        _complete();
        vmx.roll(12_345);
        uint256 expected = uint256(keccak256(abi.encode(block.chainid, address(registry), id)));
        assertTrue(!credential.isIssued(id));
        assertEq(credential.tokenIdFor(id), expected);
        vmx.expectEmit(address(credential));
        emit CredentialNFT.CredentialIssued(expected, id, creator, address(escrow), 300e6, 2, 12_345);
        // Anyone may call; the token still goes to the creator.
        vm.prank(stranger);
        uint256 tokenId = credential.issue(id);
        assertEq(tokenId, expected);
        assertEq(credential.ownerOf(tokenId), creator);
        assertEq(credential.balanceOf(creator), 1);
        assertEq(credential.balanceOf(stranger), 0);
        assertTrue(credential.isIssued(id));
        CredentialNFT.Credential memory c = credential.credentialOf(tokenId);
        assertEq(c.projectId, id);
        assertEq(c.escrow, address(escrow));
        assertEq(c.creator, creator);
        assertEq(c.fundingGoal, 300e6);
        assertEq(c.milestoneCount, 2);
        assertEq(c.issuedAtBlock, 12_345);
    }

    function test_issue_emitsLocked() public {
        _complete();
        uint256 tokenId = credential.tokenIdFor(id);
        vmx.expectEmit(address(credential));
        emit IERC5192.Locked(tokenId);
        credential.issue(id);
        assertTrue(credential.locked(tokenId));
    }

    function test_tokenIdDependsOnTheChain() public {
        json.chainId(1);
        assertEq(credential.tokenIdFor(id), uint256(keccak256(abi.encode(uint256(1), address(registry), id))));
    }

    /// @dev The v3 spec does not name an error for a second issue. The number is fixed by the project, so the ERC-721
    /// mint itself must refuse it; its standard error for an existing token is ERC721InvalidSender(0).
    function test_issueTwice() public {
        uint256 tokenId = _issued();
        bytes32 record = keccak256(abi.encode(credential.credentialOf(tokenId)));
        vmx.roll(vmx.getBlockNumber() + 100);
        address[2] memory callers = [creator, stranger];
        for (uint256 i = 0; i < 2; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721InvalidSender.selector, address(0)));
            credential.issue(id);
        }
        assertEq(credential.balanceOf(creator), 1);
        assertEq(credential.ownerOf(tokenId), creator);
        assertEq(keccak256(abi.encode(credential.credentialOf(tokenId))), record);
    }

    function _notCompleted(IMilestoneEscrow.ProjectState state) private {
        assertEq(uint256(escrow.state()), uint256(state));
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.ProjectNotCompleted.selector, id, state));
        credential.issue(id);
        assertTrue(!credential.isIssued(id));
    }

    function test_issue_onlyWhenCompleted() public {
        _notCompleted(IMilestoneEscrow.ProjectState.Active);
        // One milestone of two is not enough.
        _release(_wordFor(0, 8));
        _notCompleted(IMilestoneEscrow.ProjectState.Active);
        _skip(30 days + 1);
        escrow.expire();
        _notCompleted(IMilestoneEscrow.ProjectState.Refundable);
        (id, escrow) = _project(_amounts(100e6));
        _notCompleted(IMilestoneEscrow.ProjectState.Funding);
    }

    function test_issue_unknownProject() public {
        bytes32 unknown = keccak256("unknown");
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.UnknownProject.selector, unknown));
        credential.issue(unknown);
    }

    function test_issue_registryDisagreesWithItself() public {
        _complete();
        FakeBook book = new FakeBook();
        CredentialNFT other = new CredentialNFT(IReviewCoordinator(address(book)));
        book.set(id, address(escrow), keccak256("another project"));
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.RegistryBindingMismatch.selector, id));
        other.issue(id);
        book.set(id, address(escrow), bytes32(0));
        vm.expectRevert(abi.encodeWithSelector(CredentialNFT.RegistryBindingMismatch.selector, id));
        other.issue(id);
    }

    function test_constructor() public {
        assertEq(address(credential.coordinator()), address(coordinator));
        assertEq(address(credential.registry()), address(registry));
        FakeBook book = new FakeBook();
        book.setRegistry(address(0));
        address[3] memory wrong = [address(0), address(0xE0A), address(book)];
        for (uint256 i = 0; i < 3; ++i) {
            try new CredentialNFT(IReviewCoordinator(wrong[i])) returns (CredentialNFT) {
                revert("credential was created");
            } catch (bytes memory reason) {
                assertRevertReason(reason, abi.encodeWithSelector(CredentialNFT.InvalidCoordinator.selector));
            }
        }
    }

    // ---------------------------------------------------------------- soulbound

    function _stuck(address who, bytes memory data) private {
        vm.prank(who);
        (bool ok, bytes memory answer) = address(credential).call(data);
        assertTrue(!ok);
        assertRevertReason(answer, abi.encodeWithSelector(CredentialNFT.CredentialNonTransferable.selector));
    }

    function test_soulbound() public {
        uint256 tokenId = _issued();
        address[2] memory callers = [creator, stranger];
        for (uint256 i = 0; i < 2; ++i) {
            address who = callers[i];
            _stuck(who, abi.encodeCall(credential.transferFrom, (creator, stranger, tokenId)));
            _stuck(who, abi.encodeCall(credential.transferFrom, (creator, creator, tokenId)));
            _stuck(
                who, abi.encodeWithSignature("safeTransferFrom(address,address,uint256)", creator, stranger, tokenId)
            );
            _stuck(
                who,
                abi.encodeWithSignature(
                    "safeTransferFrom(address,address,uint256,bytes)", creator, stranger, tokenId, "x"
                )
            );
            _stuck(who, abi.encodeCall(credential.approve, (stranger, tokenId)));
            _stuck(who, abi.encodeCall(credential.approve, (address(0), tokenId)));
            _stuck(who, abi.encodeCall(credential.setApprovalForAll, (stranger, true)));
            _stuck(who, abi.encodeCall(credential.setApprovalForAll, (stranger, false)));
        }
        assertEq(credential.ownerOf(tokenId), creator);
        assertEq(credential.getApproved(tokenId), address(0));
        assertTrue(!credential.isApprovedForAll(creator, stranger));
        assertTrue(credential.locked(tokenId));
    }

    function test_interfaces() public view {
        bytes4[4] memory yes = [bytes4(0x01ffc9a7), bytes4(0x80ac58cd), bytes4(0x5b5e139f), bytes4(0xb45a3c0e)];
        for (uint256 i = 0; i < 4; ++i) {
            assertTrue(credential.supportsInterface(yes[i]));
        }
        assertTrue(!credential.supportsInterface(0xffffffff));
        assertTrue(!credential.supportsInterface(0x12345678));
        assertTrue(type(IERC5192).interfaceId == bytes4(0xb45a3c0e));
    }

    function test_tokenThatDoesNotExist() public {
        uint256 tokenId = credential.tokenIdFor(id);
        bytes memory expected = abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, tokenId);
        vm.expectRevert(expected);
        credential.locked(tokenId);
        vm.expectRevert(expected);
        credential.tokenURI(tokenId);
        vm.expectRevert(expected);
        credential.credentialOf(tokenId);
        vm.expectRevert(expected);
        credential.ownerOf(tokenId);
        vm.expectRevert(expected);
        credential.getApproved(tokenId);
    }

    // ---------------------------------------------------------------- tokenURI

    /// @dev Letters are compared without case, because addresses may be written with a checksum or without.
    function _contains(string memory text, string memory part) private pure returns (bool) {
        (bytes memory a, bytes memory b) = (bytes(text), bytes(part));
        for (uint256 i = 0; i + b.length <= a.length; ++i) {
            uint256 k;
            while (k < b.length && _low(a[i + k]) == _low(b[k])) ++k;
            if (k == b.length) return true;
        }
        return false;
    }

    function _low(bytes1 c) private pure returns (bytes1) {
        return c >= "A" && c <= "Z" ? bytes1(uint8(c) + 32) : c;
    }

    function _is(string memory text, string memory key, string memory value) private pure {
        string memory got = json.parseJsonString(text, key);
        require(keccak256(bytes(got)) == keccak256(bytes(value)), string.concat("wrong ", key, ": ", got));
    }

    /// @dev The v3 spec does not name an encoding. The contract writes plain JSON (utf8), not base64, so the test also
    /// checks that the text has no letter that would cut or change an unencoded data link.
    function test_tokenURI() public {
        _complete();
        vmx.roll(12_345);
        uint256 tokenId = credential.issue(id);
        bytes memory uri = bytes(credential.tokenURI(tokenId));
        bytes memory prefix = "data:application/json;utf8,";
        bytes memory body = new bytes(uri.length - prefix.length);
        for (uint256 i = 0; i < uri.length; ++i) {
            if (i < prefix.length) {
                assertTrue(uri[i] == prefix[i]);
            } else {
                assertTrue(uri[i] != "#" && uri[i] != "%" && uri[i] >= 0x20 && uri[i] < 0x7f);
                body[i - prefix.length] = uri[i];
            }
        }
        string memory text = string(body);
        // The cheatcode fails on text that is not JSON. Addresses are written in lower case.
        assertTrue(bytes(json.parseJsonString(text, ".name")).length != 0);
        assertTrue(bytes(json.parseJsonString(text, ".description")).length != 0);
        _is(text, ".projectId", json.toString(id));
        _is(text, ".registry", _lower(json.toString(address(registry))));
        _is(text, ".escrow", _lower(json.toString(address(escrow))));
        _is(text, ".creator", _lower(json.toString(creator)));
        _is(text, ".fundingGoal", "300000000");
        _is(text, ".milestoneCount", "2");
        _is(text, ".issuedAtBlock", "12345");
        require(_contains(text, "v3"), "metadata does not say v3");
        require(!_contains(text, "v2"), "metadata still says v2");
        // These words would claim more than an educational testnet project can.
        require(!_contains(text, "audited"), "claims an audit");
        require(!_contains(text, "production"), "claims production use");
    }

    function _lower(string memory text) private pure returns (string memory) {
        bytes memory b = bytes(text);
        for (uint256 i = 0; i < b.length; ++i) {
            b[i] = _low(b[i]);
        }
        return string(b);
    }

    function test_nameAndSymbol() public view {
        assertTrue(bytes(credential.name()).length != 0);
        assertTrue(bytes(credential.symbol()).length != 0);
    }
}
