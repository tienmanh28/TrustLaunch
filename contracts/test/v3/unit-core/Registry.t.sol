// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "../../../src/v3/interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {MockWrapper} from "../base/MockWrapper.sol";
import {V3Base} from "../base/V3Base.sol";
import {OddToken, Reenterer} from "./OddTokens.sol";

/// @notice createProject (spec 5.5) and the relations between constants of different contracts (spec 4).
contract RegistryTest is V3Base {
    uint64 private constant DEADLINE = 1_800_000_000 + 30 days;
    bytes32 private constant HASH = keccak256("meta");

    function setUp() public {
        _deploy();
        _seats(8);
        _give(creator, 1000e6);
    }

    function _bytes(uint256 length) private pure returns (string memory) {
        bytes memory out = new bytes(length);
        for (uint256 i = 0; i < length; ++i) {
            out[i] = "a";
        }
        return string(out);
    }

    function _create(string memory slug, string memory uri, bytes32 hash) private returns (bytes32 id, address at) {
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6));
        vm.prank(creator);
        return registry.createProject(slug, uri, hash, DEADLINE, terms);
    }

    function _refused(string memory slug, string memory uri, bytes32 hash, bytes4 expected) private {
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6));
        vm.prank(creator);
        vm.expectRevert(expected);
        registry.createProject(slug, uri, hash, DEADLINE, terms);
    }

    // ---------------------------------------------------------------- createProject

    function test_createProject() public {
        bytes32 expectedId = keccak256(abi.encode(creator, keccak256(bytes("my-slug"))));
        address expectedAt = vmx.computeCreateAddress(address(registry), vmx.getNonce(address(registry)));
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6, 250e6));
        terms[1].workDuration = 12 days;
        vmx.expectEmit(address(registry));
        emit IProjectRegistry.ProjectCreated(expectedId, creator, expectedAt, "my-slug", "ipfs://x", HASH);
        vm.prank(creator);
        (bytes32 id, address at) = registry.createProject("my-slug", "ipfs://x", HASH, DEADLINE, terms);
        assertEq(id, expectedId);
        assertEq(at, expectedAt);
        assertEq(registry.escrowOf(id), at);
        assertEq(registry.projectOf(at), id);

        MilestoneEscrow escrow = MilestoneEscrow(at);
        assertEq(escrow.CREATOR(), creator);
        assertEq(escrow.COORDINATOR(), address(coordinator));
        assertEq(address(escrow.TOKEN()), address(token));
        assertEq(escrow.FUNDING_DEADLINE(), DEADLINE);
        assertEq(escrow.GOAL(), 350e6);
        assertEq(escrow.milestoneCount(), 2);
        assertEq(escrow.terms(1).amount, 250e6);
        assertEq(escrow.terms(1).workDuration, 12 days);
        // 80 per milestone, held by the pool and none by the registry or the escrow.
        assertEq(token.balanceOf(creator), 840e6);
        assertEq(pool.funds(address(coordinator)), 160e6);
        assertEq(coordinator.budget(id), 160e6);
        assertEq(token.balanceOf(address(registry)), 0);
        assertEq(token.balanceOf(at), 0);
    }

    function test_unknownIsZero() public view {
        assertEq(registry.escrowOf(bytes32(uint256(1))), address(0));
        assertEq(registry.projectOf(stranger), bytes32(0));
    }

    function test_slugLength() public {
        _refused("", "u", HASH, IProjectRegistry.BadSlug.selector);
        _refused(_bytes(2), "u", HASH, IProjectRegistry.BadSlug.selector);
        _refused(_bytes(65), "u", HASH, IProjectRegistry.BadSlug.selector);
        _create(_bytes(3), "u", HASH);
        _create(_bytes(64), "u", HASH);
        // Bytes, not letters, and any bytes at all.
        _create(unicode"é!", "u", HASH);
        _refused(unicode"é", "u", HASH, IProjectRegistry.BadSlug.selector);
    }

    function test_uriAndHash() public {
        bytes4 bad = IProjectRegistry.BadEvidence.selector;
        _refused("slug", "", HASH, bad);
        _refused("slug", _bytes(257), HASH, bad);
        _refused("slug", "u", bytes32(0), bad);
        _create("slug", "u", bytes32(uint256(1)));
        _create("slug-2", _bytes(256), HASH);
    }

    function test_exists() public {
        (bytes32 first,) = _create("slug", "u", HASH);
        _refused("slug", "other", keccak256("other"), IProjectRegistry.Exists.selector);
        // The same slug of another creator is another project.
        _give(stranger, 80e6);
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6));
        vm.prank(stranger);
        (bytes32 second,) = registry.createProject("slug", "u", HASH, DEADLINE, terms);
        assertTrue(first != second);
        assertEq(second, keccak256(abi.encode(stranger, keccak256(bytes("slug")))));
    }

    function test_badTermsComeThrough() public {
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6 - 1));
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.BadTerms.selector);
        registry.createProject("slug", "u", HASH, DEADLINE, terms);
        terms = _terms(_amounts(100e6));
        vm.prank(creator);
        vm.expectRevert(IMilestoneEscrow.BadTerms.selector);
        registry.createProject("slug", "u", HASH, uint64(1_800_000_000 + 90 days + 1), terms);
        assertEq(token.balanceOf(creator), 1000e6);
        // The failed tries did not use up the slug.
        _create("slug", "u", HASH);
    }

    /// @dev walletCount counts staying wallets only, mature or not.
    function test_poolTooSmall() public {
        vm.prank(reviewers[7]);
        pool.requestExit(7);
        _refused("slug", "u", HASH, IReviewCoordinator.PoolTooSmall.selector);
        assertEq(registry.escrowOf(keccak256(abi.encode(creator, keccak256(bytes("slug"))))), address(0));
        _give(reviewers[7], 240e6);
        vm.prank(reviewers[7]);
        pool.stake();
        _create("slug", "u", HASH);
    }

    function test_budgetMustBeApproved() public {
        vm.prank(creator);
        token.approve(address(pool), 80e6 - 1);
        _refused("slug", "u", HASH, MockUSDC.InsufficientAllowance.selector);
        assertEq(pool.funds(address(coordinator)), 0);
        vm.prank(creator);
        token.approve(address(pool), 80e6);
        _create("slug", "u", HASH);
        assertEq(token.allowance(creator, address(pool)), 0);
    }

    /// @dev Reviewers and others left an approval at the pool; only the caller may pay.
    function test_nobodyElsePays() public {
        _give(funder, 500e6);
        _give(reviewers[0], 500e6);
        _create("slug", "u", HASH);
        assertEq(token.balanceOf(funder), 500e6);
        assertEq(token.balanceOf(reviewers[0]), 500e6);
        assertEq(token.balanceOf(creator), 920e6);
    }

    function test_reentry() public {
        OddToken odd = new OddToken();
        odd.mint(address(this), 1_000_000e6);
        token = MockUSDC(address(odd));
        wrapper = new MockWrapper();
        _deployCore(address(wrapper));
        delete reviewers;
        _seats(8);
        Reenterer thief = new Reenterer();
        odd.mint(address(thief), 500e6);
        thief.exec(address(odd), abi.encodeCall(odd.approve, (address(pool), type(uint256).max)));
        IMilestoneEscrow.Terms[] memory terms = _terms(_amounts(100e6));
        thief.prepare(address(registry), abi.encodeCall(registry.createProject, ("two", "u", HASH, DEADLINE, terms)));
        odd.setHook(address(thief));
        thief.exec(address(registry), abi.encodeCall(registry.createProject, ("one", "u", HASH, DEADLINE, terms)));
        assertTrue(thief.called());
        assertTrue(!thief.succeeded());
        assertRevertReason(
            thief.answer(), abi.encodeWithSelector(ReentrancyGuard.ReentrancyGuardReentrantCall.selector)
        );
        assertEq(odd.balanceOf(address(thief)), 420e6);
    }

    // ---------------------------------------------------------------- relations between contracts

    function test_relations_money() public {
        (, address at) = _create("slug", "u", HASH);
        MilestoneEscrow escrow = MilestoneEscrow(at);
        assertEq(coordinator.SEAT(), pool.SEAT());
        assertEq(court.REVIEWER_SEAT(), pool.SEAT());
        assertTrue(court.SILENT_SLASH() <= pool.RESERVE());
        assertEq(coordinator.BUDGET_PER_MILESTONE(), uint256(escrow.MAX_ATTEMPTS()) * coordinator.FEE());
        assertEq(coordinator.BUDGET_PER_MILESTONE(), 80e6);
    }

    function test_relations_time() public {
        (, address at) = _create("slug", "u", HASH);
        MilestoneEscrow escrow = MilestoneEscrow(at);
        uint256 review = uint256(coordinator.DRAW_WINDOW()) + pool.DRAW_EXPIRY() + coordinator.REVIEW_PERIOD();
        assertEq(review, 19 days);
        assertTrue(review < escrow.REVIEW_LIMIT());
        uint256 appeal =
            uint256(court.DRAW_WINDOW()) + pool.DRAW_EXPIRY() + court.COMMIT_PERIOD() + court.REVEAL_PERIOD();
        assertEq(appeal, 9 days);
        assertTrue(appeal < escrow.APPEAL_LIMIT());
        assertTrue(coordinator.REDRAW_DELAY() > uint256(coordinator.REVIEW_PERIOD()) + escrow.CHALLENGE_WINDOW());
        assertEq(coordinator.REDRAW_DELAY(), 6 days);
    }

    /// @dev publicUntil is counted by the Court from a constant of its own, so a real case is needed to compare it.
    function test_relations_publicUntilIsTheChallengeWindow() public {
        _skip(7 days);
        (bytes32 id, MilestoneEscrow escrow) = _funded(_amounts(100e6));
        uint256 draw = _submit(id, escrow);
        _word(draw, 1);
        _process();
        _skip(1 days);
        _decide(id, escrow, IReviewCoordinator.Decision.Approved);
        uint256 decidedAt = _now();
        assertEq(escrow.stageSince(), decidedAt);
        _skip(1 days);
        (uint256 caseId,) = _challenge(id, escrow, stranger);
        assertEq(court.getCase(caseId).publicUntil, decidedAt + 3 days);
        assertEq(court.getCase(caseId).publicUntil, decidedAt + escrow.CHALLENGE_WINDOW());
    }
}
