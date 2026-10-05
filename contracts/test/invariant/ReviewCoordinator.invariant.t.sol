// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase, Vm} from "../TestBase.sol";
import {ReviewCoordinator} from "../../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../../src/ReviewerStaking.sol";
import {ProjectRegistry} from "../../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";

contract CoordinatorHandler {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    ReviewCoordinator public immutable coordinator;
    MockUSDC public immutable token;
    address public constant REVIEWER = address(0xa100);
    bytes32[] public ids;
    bytes32[] public acceptedIds;
    mapping(bytes32 => uint256) public available;
    mapping(bytes32 => uint256) public reserved;
    mapping(bytes32 => uint256) public refundable;
    mapping(bytes32 => bool) public terminalReview;
    uint256 public credited;
    uint256 public rewardPaid;
    uint256 public refundPaid;
    uint256 public slashed;
    uint256 public slashPaid;
    uint256 public staked;
    uint256 public withdrawn;
    uint256 public withdrawals;
    bool public replayViolation;
    uint256 public accepted;
    uint256 public decisions;
    uint256 public timeouts;
    uint256 public cancellations;
    uint256 public expirations;
    uint256 public closes;

    constructor(ReviewCoordinator c, MockUSDC t) {
        coordinator = c;
        token = t;
    }

    function initialize() external {
        require(ids.length == 0);
        token.approve(address(coordinator), type(uint256).max);
        for (uint256 i; i < 6; i++) {
            MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](1);
            milestones[0] =
                MilestoneEscrow.MilestoneInput(100e6, uint64(block.timestamp + 20 days), keccak256("criteria"));
            string[6] memory slugs =
                ["project-one", "project-two", "project-three", "project-four", "project-five", "project-six"];
            ProjectRegistry.ProjectInput memory input = ProjectRegistry.ProjectInput(
                slugs[i],
                keccak256("meta"),
                "ipfs://meta",
                address(coordinator),
                100e6,
                uint64(block.timestamp + 1 days),
                48 hours,
                48 hours,
                milestones
            );
            (bytes32 id, address deployed) = coordinator.registry().createProject(input);
            ids.push(id);
            coordinator.registerProject(id);
            available[id] = 20e6;
            MilestoneEscrow e = MilestoneEscrow(deployed);
            token.approve(deployed, 100e6);
            e.contribute(100e6);
            e.activateProject();
            e.submitEvidence(0, keccak256("evidence"), "ipfs://evidence");
        }
        address spender = address(coordinator.staking());
        vm.prank(REVIEWER);
        token.approve(spender, type(uint256).max);
        deposit(500e6 - 1);
    }

    function deposit(uint256 seed) public {
        uint256 amount = 1 + seed % 500e6;
        ReviewerStaking staking = coordinator.staking();
        vm.prank(REVIEWER);
        staking.stake(amount);
        staked += amount;
    }

    function propose(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        try coordinator.proposeReview(id, 0, REVIEWER) returns (bytes32) {
            available[id] -= 10e6;
            reserved[id] += 10e6;
        } catch {}
    }

    function cancel(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        bytes32 p = coordinator.getProject(id).openProposal;
        if (p == 0) return;
        try coordinator.cancelProposal(p) {
            available[id] += 10e6;
            reserved[id] -= 10e6;
            cancellations++;
        } catch {}
    }

    function expire(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        bytes32 p = coordinator.getProject(id).openProposal;
        if (p == 0) return;
        try coordinator.expireProposal(p) {
            available[id] += 10e6;
            reserved[id] -= 10e6;
            expirations++;
        } catch {}
    }

    function accept(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        bytes32 p = coordinator.getProject(id).openProposal;
        if (p == 0) return;
        bytes32 reviewId = coordinator.getProposal(id).reviewId;
        vm.prank(REVIEWER);
        try coordinator.acceptReview(p) {
            acceptedIds.push(reviewId);
            accepted++;
        } catch {}
    }

    function decide(uint256 seed, bool approved) public {
        bytes32 id = ids[seed % ids.length];
        bytes32 r = coordinator.getProject(id).openReview;
        if (r == 0) return;
        vm.prank(REVIEWER);
        try coordinator.recordDecision(r, approved, keccak256("reason")) {
            reserved[id] -= 10e6;
            credited += 10e6;
            terminalReview[r] = true;
            decisions++;
        } catch {}
    }

    function timeout(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        bytes32 r = coordinator.getProject(id).openReview;
        if (r == 0) return;
        try coordinator.settleTimeout(r) {
            reserved[id] -= 10e6;
            available[id] += 10e6;
            terminalReview[r] = true;
            slashed += 10e6;
            timeouts++;
        } catch {}
    }

    function baseline(uint256 seed, bool retry) public {
        MilestoneEscrow e = MilestoneEscrow(coordinator.getProject(ids[seed % ids.length]).escrow);
        MilestoneEscrow.Milestone memory m = e.getMilestone(0);
        if (m.state == MilestoneEscrow.MilestoneState.Approved) {
            try e.finalizeMilestone(0) {} catch {}
        } else if (m.state == MilestoneEscrow.MilestoneState.Rejected && retry) {
            try e.submitEvidence(0, keccak256("retry"), "ipfs://retry") {} catch {}
        } else {
            try e.processMilestoneTimeout(0) {} catch {}
        }
    }

    function close(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        try coordinator.closeProjectBudget(id) {
            refundable[id] += available[id];
            available[id] = 0;
            closes++;
        } catch {}
    }

    function claimReward() public {
        vm.prank(REVIEWER);
        try coordinator.claimRewards() {
            rewardPaid += credited;
            credited = 0;
        } catch {}
    }

    function claimRefund(uint256 seed) public {
        bytes32 id = ids[seed % ids.length];
        try coordinator.claimProjectRefund(id) {
            refundPaid += refundable[id];
            refundable[id] = 0;
        } catch {}
    }

    function claimSlash() public {
        try coordinator.staking().claimSlashCredit() {
            slashPaid = slashed;
        } catch {}
    }

    function withdrawal(uint256 seed, bool cancelRequest) public {
        ReviewerStaking staking = coordinator.staking();
        vm.prank(REVIEWER);
        if (cancelRequest) {
            try staking.cancelWithdraw() {} catch {}
        } else {
            try staking.requestWithdraw(1 + seed % 100e6) {} catch {}
        }
    }

    function executeWithdrawal() public {
        ReviewerStaking staking = coordinator.staking();
        uint256 amount = staking.pendingWithdrawal(REVIEWER);
        vm.prank(REVIEWER);
        try staking.withdraw() {
            withdrawn += amount;
            withdrawals++;
        } catch {}
    }

    // Probe historical terminal records while newer projects/attempts may be active.
    function replay(uint256 seed) public {
        if (acceptedIds.length == 0) return;
        bytes32 id = acceptedIds[seed % acceptedIds.length];
        if (!terminalReview[id]) return;
        vm.prank(REVIEWER);
        (bool ok,) =
            address(coordinator).call(abi.encodeCall(ReviewCoordinator.recordDecision, (id, true, keccak256("replay"))));
        if (ok) replayViolation = true;
        (ok,) = address(coordinator).call(abi.encodeCall(ReviewCoordinator.settleTimeout, (id)));
        if (ok) replayViolation = true;
    }

    function advance(uint32 seed) public {
        vm.warp(block.timestamp + 1 + seed % 3 days);
    }

    function reviewCount() external view returns (uint256) {
        return acceptedIds.length;
    }
}

contract ReviewCoordinatorInvariantTest is TestBase {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }
    CoordinatorHandler internal handler;
    ReviewCoordinator internal coordinator;
    MockUSDC internal token;

    function setUp() public {
        vm.warp(1000);
        token = new MockUSDC(type(uint128).max);
        coordinator = new ReviewCoordinator(new ProjectRegistry(token));
        handler = new CoordinatorHandler(coordinator, token);
        token.transfer(address(handler), 10000e6);
        token.transfer(handler.REVIEWER(), 1e24);
        handler.initialize();
        // Nonvacuous success coverage for consent, both decisions, retry, both timeout
        // orders, proposal cleanup, creator refunds and the three credit ledgers.
        handler.propose(0);
        handler.cancel(0);
        handler.propose(0);
        handler.accept(0);
        handler.decide(0, false);
        handler.baseline(0, true);
        handler.propose(0);
        handler.accept(0);
        handler.decide(0, true);
        handler.baseline(0, false);
        handler.close(0);
        handler.claimReward();
        handler.propose(1);
        handler.accept(1);
        handler.propose(2);
        handler.accept(2);
        handler.propose(3);
        handler.advance(uint32(48 hours));
        handler.timeout(1);
        handler.baseline(2, false);
        handler.baseline(2, true);
        handler.timeout(2);
        handler.expire(3);
        handler.claimSlash();
        handler.withdrawal(10e6 - 1, false);
        handler.advance(uint32(48 hours));
        handler.executeWithdrawal();
        handler.replay(0);
    }

    function targetContracts() external view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function targetSelectors() external view returns (FuzzSelector[] memory targets) {
        targets = new FuzzSelector[](1);
        bytes4[] memory s = new bytes4[](16);
        s[0] = handler.deposit.selector;
        s[1] = handler.propose.selector;
        s[2] = handler.cancel.selector;
        s[3] = handler.expire.selector;
        s[4] = handler.accept.selector;
        s[5] = handler.decide.selector;
        s[6] = handler.timeout.selector;
        s[7] = handler.baseline.selector;
        s[8] = handler.close.selector;
        s[9] = handler.claimReward.selector;
        s[10] = handler.claimRefund.selector;
        s[11] = handler.claimSlash.selector;
        s[12] = handler.withdrawal.selector;
        s[13] = handler.advance.selector;
        s[14] = handler.executeWithdrawal.selector;
        s[15] = handler.replay.selector;
        targets[0] = FuzzSelector(address(handler), s);
    }

    struct FuzzArtifactSelector {
        string artifact;
        bytes4[] selectors;
    }

    struct FuzzInterface {
        address addr;
        string[] artifacts;
    }
    function excludeSelectors() external pure returns (FuzzSelector[] memory values) {}
    function targetArtifactSelectors() external pure returns (FuzzArtifactSelector[] memory values) {}
    function targetArtifacts() external pure returns (string[] memory values) {}
    function excludeArtifacts() external pure returns (string[] memory values) {}
    function targetSenders() external pure returns (address[] memory values) {}
    function excludeSenders() external pure returns (address[] memory values) {}
    function excludeContracts() external pure returns (address[] memory values) {}
    function targetInterfaces() external pure returns (FuzzInterface[] memory values) {}

    function invariantRewardConservationConsentAndLocks() public view {
        assertTrue(!handler.replayViolation());
        uint256 u;
        uint256 z;
        uint256 f;
        for (uint256 i; i < 6; i++) {
            bytes32 id = handler.ids(i);
            ReviewCoordinator.Project memory p = coordinator.getProject(id);
            assertEq(p.available, handler.available(id));
            assertEq(p.reserved, handler.reserved(id));
            assertEq(p.refundable, handler.refundable(id));
            assertTrue(p.openProposal == 0 || p.openReview == 0);
            assertTrue(p.reserved == ((p.openProposal != 0 || p.openReview != 0) ? 10e6 : 0));
            u += p.available;
            z += p.reserved;
            f += p.refundable;
        }
        assertEq(coordinator.totalAvailable(), u);
        assertEq(coordinator.totalReserved(), z);
        assertEq(coordinator.totalRefundable(), f);
        assertEq(coordinator.totalRewardCredit(), handler.credited());
        assertEq(coordinator.rewardCredit(handler.REVIEWER()), handler.credited());
        assertEq(120e6, u + z + f + handler.credited() + handler.rewardPaid() + handler.refundPaid());
        assertEq(token.balanceOf(address(coordinator)), u + z + f + handler.credited());
        uint256 active;
        ReviewerStaking staking = coordinator.staking();
        for (uint256 i; i < handler.reviewCount(); i++) {
            bytes32 id = handler.acceptedIds(i);
            ReviewCoordinator.Review memory r = coordinator.getReview(id);
            (address owner, address beneficiary, ReviewerStaking.LockState state, bool timedOut) = staking.locks(id);
            assertEq(owner, handler.REVIEWER());
            assertEq(r.assignedReviewer, owner);
            assertEq(beneficiary, address(handler));
            assertTrue((r.state == ReviewCoordinator.ReviewState.Accepted) == !handler.terminalReview(id));
            assertTrue((state == ReviewerStaking.LockState.Locked) == !handler.terminalReview(id));
            assertTrue(timedOut == (r.state == ReviewCoordinator.ReviewState.TimedOut));
            if (!handler.terminalReview(id)) active++;
        }
        assertTrue(active <= 4);
        assertEq(staking.activeReviewCount(handler.REVIEWER()), active);
        assertEq(staking.lockedStake(handler.REVIEWER()), active * 100e6);
        assertEq(staking.principal(handler.REVIEWER()), handler.staked() - handler.slashed() - handler.withdrawn());
        assertTrue(staking.lockedStake(handler.REVIEWER()) <= staking.principal(handler.REVIEWER()));
        assertTrue(
            staking.pendingWithdrawal(handler.REVIEWER())
                <= staking.principal(handler.REVIEWER()) - staking.lockedStake(handler.REVIEWER())
        );
        assertEq(
            staking.availableStake(handler.REVIEWER()),
            staking.principal(handler.REVIEWER()) - staking.lockedStake(handler.REVIEWER())
                - staking.pendingWithdrawal(handler.REVIEWER())
        );
        assertEq(staking.totalSlashCredit(), handler.slashed() - handler.slashPaid());
        assertEq(token.balanceOf(address(staking)), staking.totalPrincipal() + staking.totalSlashCredit());
        assertTrue(
            handler.accepted() >= 4 && handler.decisions() >= 2 && handler.timeouts() >= 2
                && handler.cancellations() > 0 && handler.expirations() > 0 && handler.closes() > 0
                && handler.withdrawals() > 0
        );
    }
}
