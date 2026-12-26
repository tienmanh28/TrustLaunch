// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {AppealCourt} from "../../../src/v3/AppealCourt.sol";
import {CredentialNFT} from "../../../src/v3/CredentialNFT.sol";
import {MilestoneEscrow} from "../../../src/v3/MilestoneEscrow.sol";
import {ProjectRegistry} from "../../../src/v3/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../../src/v3/ReviewCoordinator.sol";
import {ReviewerPool} from "../../../src/v3/ReviewerPool.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "../../../src/v3/interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {TestBase} from "../../TestBase.sol";
import {MockWrapper} from "./MockWrapper.sol";

struct Log {
    bytes32[] topics;
    bytes data;
    address emitter;
}

/// @dev The cheatcodes that TestBase does not declare. Use `vmx` for these and `vm` for the ones in TestBase.
interface VmExtra {
    function deal(address who, uint256 value) external;
    function getNonce(address who) external view returns (uint64);
    function computeCreateAddress(address deployer, uint256 nonce) external pure returns (address);
    function getBlockTimestamp() external view returns (uint256);
    function getBlockNumber() external view returns (uint256);
    function roll(uint256 blockNumber) external;
    function expectRevert() external;
    function expectEmit() external;
    function expectEmit(address emitter) external;
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function label(address who, string calldata name) external;
    function etch(address who, bytes calldata code) external;
    function store(address who, bytes32 slot, bytes32 value) external;
    function load(address who, bytes32 slot) external view returns (bytes32);
    function mockCall(address who, bytes calldata data, bytes calldata result) external;
    function mockCallRevert(address who, bytes calldata data, bytes calldata result) external;
    function clearMockedCalls() external;
    function snapshotState() external returns (uint256);
    function revertToState(uint256 id) external returns (bool);
    function readFile(string calldata path) external view returns (string memory);
    function parseJsonUintArray(string calldata json, string calldata key) external pure returns (uint256[] memory);
    function createSelectFork(string calldata url) external returns (uint256);
    function envOr(string calldata name, string calldata fallback_) external view returns (string memory);
    function toString(uint256 value) external pure returns (string memory);
    function txGasPrice(uint256 gasPriceWei) external;
}

/// @notice Deploys v3 the way the deploy script will, and offers steps that contain no expectation about the rules.
abstract contract V3Base is TestBase {
    VmExtra internal constant vmx = VmExtra(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant UNIT = 1e6;
    address internal constant BURN = 0x000000000000000000000000000000000000dEaD;

    MockUSDC internal token;
    MockWrapper internal wrapper;
    ReviewerPool internal pool;
    ReviewCoordinator internal coordinator;
    AppealCourt internal court;
    ProjectRegistry internal registry;
    CredentialNFT internal credential;

    address internal creator = address(0xC0001);
    address internal funder = address(0xF0001);
    address internal stranger = address(0x50001);
    /// @dev reviewers[i] owns seat i when _seats() filled an empty pool.
    address[] internal reviewers;
    uint256 internal slugCount;

    receive() external payable {}

    function _deploy() internal {
        vm.warp(1_800_000_000);
        token = new MockUSDC(1_000_000_000 * UNIT);
        wrapper = _newWrapper();
        _deployCore(address(wrapper));
    }

    /// @dev Five creations in a row: the first four know each other's address before they exist.
    function _deployCore(address vrfWrapper) internal {
        uint256 nonce = vmx.getNonce(address(this));
        address coordinatorAt = vmx.computeCreateAddress(address(this), nonce + 1);
        address courtAt = vmx.computeCreateAddress(address(this), nonce + 2);
        address registryAt = vmx.computeCreateAddress(address(this), nonce + 3);
        pool = new ReviewerPool(IERC20(address(token)), vrfWrapper, coordinatorAt, courtAt);
        coordinator = new ReviewCoordinator(pool, IProjectRegistry(registryAt), courtAt);
        court = new AppealCourt(pool, coordinator);
        registry = new ProjectRegistry(IERC20(address(token)), vrfWrapper, pool, coordinator, court);
        credential = new CredentialNFT(coordinator);
    }

    // ---------------------------------------------------------------- wallets and time

    /// @dev The VRF price follows tx.gasprice, which a test starts with at 0. At 1 gwei one draw costs 0.0005 ETH.
    function _newWrapper() internal returns (MockWrapper) {
        vmx.txGasPrice(1 gwei);
        return new MockWrapper();
    }

    function _now() internal view returns (uint256) {
        return vmx.getBlockTimestamp();
    }

    function _skip(uint256 time) internal {
        vm.warp(_now() + time);
    }

    /// @dev Gives tokens and ETH, and approves every contract that may pull tokens from this wallet.
    function _give(address who, uint256 amount) internal {
        token.transfer(who, amount);
        vmx.deal(who, 100 ether);
        vm.prank(who);
        token.approve(address(pool), type(uint256).max);
    }

    function _seat(address who) internal returns (uint256 id) {
        _give(who, 240 * UNIT);
        vm.prank(who);
        id = pool.stake();
    }

    /// @dev Adds `count` new wallets with one seat each. They are not mature yet.
    function _seats(uint256 count) internal {
        for (uint256 i = 0; i < count; ++i) {
            address who = address(uint160(0xA0000 + reviewers.length + 1));
            reviewers.push(who);
            _seat(who);
        }
    }

    // ---------------------------------------------------------------- projects

    function _terms(uint256[] memory amounts) internal pure returns (IMilestoneEscrow.Terms[] memory terms) {
        terms = new IMilestoneEscrow.Terms[](amounts.length);
        for (uint256 i = 0; i < amounts.length; ++i) {
            terms[i] = IMilestoneEscrow.Terms(uint128(amounts[i]), 30 days);
        }
    }

    function _amounts(uint256 a) internal pure returns (uint256[] memory list) {
        list = new uint256[](1);
        list[0] = a;
    }

    function _amounts(uint256 a, uint256 b) internal pure returns (uint256[] memory list) {
        list = new uint256[](2);
        (list[0], list[1]) = (a, b);
    }

    /// @dev Milestones of 30 days of work each, funding open for 30 days. Not funded yet.
    function _project(uint256[] memory amounts) internal returns (bytes32 id, MilestoneEscrow escrow) {
        _give(creator, 80 * UNIT * amounts.length);
        string memory slug = string.concat("project-", vmx.toString(++slugCount));
        vm.prank(creator);
        address at;
        (id, at) =
            registry.createProject(slug, "ipfs://meta", keccak256("meta"), uint64(_now() + 30 days), _terms(amounts));
        escrow = MilestoneEscrow(at);
    }

    function _fund(MilestoneEscrow escrow, address who, uint256 amount) internal {
        _give(who, amount);
        vm.prank(who);
        token.approve(address(escrow), type(uint256).max);
        vm.prank(who);
        escrow.contribute(amount);
    }

    function _funded(uint256[] memory amounts) internal returns (bytes32 id, MilestoneEscrow escrow) {
        (id, escrow) = _project(amounts);
        _fund(escrow, funder, escrow.GOAL());
    }

    // ---------------------------------------------------------------- draws

    /// @dev Submits the current milestone as the creator and pays for one draw.
    function _submit(bytes32 id, MilestoneEscrow escrow) internal returns (uint256 draw) {
        uint256 milestone = escrow.current();
        vm.prank(creator);
        coordinator.submit{value: 0.01 ether}(id, milestone, keccak256("evidence"), "ipfs://evidence");
        draw = pool.drawCount() - 1;
    }

    /// @dev Request ids of the wrapper start at 1 and draws at 0; with one wrapper and no other caller they stay in step.
    function _word(uint256 draw, uint256 word) internal returns (bool ok) {
        ok = wrapper.fulfill(draw + 1, word);
    }

    /// @dev A word whose first pick is live[index] for a draw with this snapshot.
    function _wordFor(uint256 index, uint256 snapshot) internal pure returns (uint256 word) {
        while (uint256(keccak256(abi.encode(word, uint256(0)))) % snapshot != index) ++word;
    }

    /// @dev A word whose first three picks are exactly these three entries of live, in this order.
    function _wordFor(uint256[3] memory index, uint256 snapshot) internal pure returns (uint256 word) {
        while (true) {
            uint256 i;
            while (i < 3 && uint256(keccak256(abi.encode(word, i))) % snapshot == index[i]) ++i;
            if (i == 3) return word;
            ++word;
        }
    }

    function _process() internal {
        pool.processDraws(256);
    }

    function _reviewer(bytes32 id, MilestoneEscrow escrow) internal view returns (address) {
        return coordinator.reviewerOf(id, escrow.current(), escrow.attempt());
    }

    function _decide(bytes32 id, MilestoneEscrow escrow, IReviewCoordinator.Decision decision) internal {
        (uint256 milestone, uint256 attempt) = (escrow.current(), escrow.attempt());
        address reviewer = coordinator.reviewerOf(id, milestone, attempt);
        vm.prank(reviewer);
        coordinator.decide(id, milestone, attempt, decision, keccak256("report"), "ipfs://report");
    }

    // ---------------------------------------------------------------- appeals

    function _challenge(bytes32 id, MilestoneEscrow escrow, address who)
        internal
        returns (uint256 caseId, uint256 draw)
    {
        uint256 milestone = escrow.current();
        _give(who, 75 * UNIT);
        vm.prank(who);
        caseId = court.challenge{value: 0.01 ether}(id, milestone, keccak256("claim"), "ipfs://claim");
        draw = pool.drawCount() - 1;
    }

    function _jurors(uint256 caseId) internal view returns (address[3] memory jurors) {
        (,, uint32[] memory seats) = pool.drawResult(court.getCase(caseId).drawPlusOne - 1);
        for (uint256 i = 0; i < 3; ++i) {
            jurors[i] = pool.seatOwner(seats[i]);
        }
    }

    function _salt(address juror) internal pure returns (bytes32) {
        return keccak256(abi.encode("salt", juror));
    }

    /// @dev Vote 0 means that the juror stays silent.
    function _commit(uint256 caseId, address juror, uint8 vote) internal {
        if (vote == 0) return;
        bytes32 sealedVote = court.voteHash(caseId, juror, vote, _salt(juror));
        vm.prank(juror);
        court.commit(caseId, sealedVote);
    }

    function _reveal(uint256 caseId, address juror, uint8 vote) internal {
        if (vote == 0) return;
        vm.prank(juror);
        court.reveal(caseId, vote, _salt(juror));
    }
}
