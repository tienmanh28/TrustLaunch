// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {TestBase, Vm} from "../TestBase.sol";
import {ReviewerStaking} from "../../src/ReviewerStaking.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {IERC20} from "../../src/interfaces/IERC20.sol";

contract StakingHandler {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    ReviewerStaking public immutable staking;
    MockUSDC public immutable token;
    address public constant AUTHORITY = address(0xC001);
    address public constant BENEFICIARY = address(0xCAFE);

    struct Model {
        uint256 free;
        uint256 bonds;
        uint256 pending;
        uint256 ready;
    }
    mapping(address => Model) public model;

    struct Record {
        address reviewer;
        bool settled;
        bool timeout;
    }
    Record[] public records;
    uint256 public deposited;
    uint256 public withdrawn;
    uint256 public slashed;
    uint256 public paid;
    uint256 public deposits;
    uint256 public settlements;
    uint256 public withdrawals;
    uint256 public cancellations;
    bool public replayViolation;

    constructor(ReviewerStaking staking_, MockUSDC token_) {
        staking = staking_;
        token = token_;
    }

    function actor(uint256 seed) public pure returns (address) {
        return address(uint160(0x1000 + seed % 3));
    }

    function deposit(uint256 seed, uint256 amountSeed) public {
        address a = actor(seed);
        uint256 amount = 1 + amountSeed % 1000e6;
        vm.prank(a);
        staking.stake(amount);
        model[a].free += amount;
        deposited += amount;
        deposits++;
    }

    function lock(uint256 seed) public {
        address a = actor(seed);
        Model storage m = model[a];
        if (m.free < 100e6 || m.bonds == 4) return;
        bytes32 id = bytes32(records.length + 1);
        vm.prank(AUTHORITY);
        staking.lock(id, a, BENEFICIARY);
        records.push(Record(a, false, false));
        m.free -= 100e6;
        m.bonds++;
    }

    function settle(uint256 seed, bool timeout) public {
        if (records.length == 0) return;
        uint256 index = seed % records.length;
        Record storage r = records[index];
        if (r.settled) return;
        vm.prank(AUTHORITY);
        staking.settleLock(bytes32(index + 1), timeout);
        r.settled = true;
        r.timeout = timeout;
        Model storage m = model[r.reviewer];
        m.bonds--;
        m.free += timeout ? 90e6 : 100e6;
        if (timeout) slashed += 10e6;
        settlements++;
        vm.prank(AUTHORITY);
        (bool ok,) = address(staking).call(abi.encodeCall(ReviewerStaking.settleLock, (bytes32(index + 1), !timeout)));
        if (ok) replayViolation = true;
    }

    function request(uint256 seed, uint256 amountSeed) public {
        address a = actor(seed);
        Model storage m = model[a];
        if (m.pending != 0 || m.free == 0) return;
        uint256 amount = 1 + amountSeed % m.free;
        vm.prank(a);
        staking.requestWithdraw(amount);
        m.free -= amount;
        m.pending = amount;
        m.ready = block.timestamp + 48 hours;
    }

    function cancel(uint256 seed) public {
        address a = actor(seed);
        Model storage m = model[a];
        if (m.pending == 0) return;
        vm.prank(a);
        staking.cancelWithdraw();
        m.free += m.pending;
        m.pending = 0;
        m.ready = 0;
        cancellations++;
    }

    function withdraw(uint256 seed) public {
        address a = actor(seed);
        Model storage m = model[a];
        if (m.pending == 0 || block.timestamp < m.ready) return;
        uint256 amount = m.pending;
        vm.prank(a);
        staking.withdraw();
        m.pending = 0;
        m.ready = 0;
        withdrawn += amount;
        withdrawals++;
    }

    function claim() public {
        if (slashed == paid) return;
        vm.prank(BENEFICIARY);
        staking.claimSlashCredit();
        paid = slashed;
    }

    function advance(uint32 seed) public {
        vm.warp(block.timestamp + 1 + seed % 3 days);
    }

    function recordCount() external view returns (uint256) {
        return records.length;
    }
}

contract ReviewerStakingInvariantTest is TestBase {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    struct FuzzArtifactSelector {
        string artifact;
        bytes4[] selectors;
    }

    struct FuzzInterface {
        address addr;
        string[] artifacts;
    }

    StakingHandler internal handler;
    ReviewerStaking internal staking;
    MockUSDC internal token;

    function setUp() public {
        token = new MockUSDC(type(uint128).max);
        staking = new ReviewerStaking(IERC20(address(token)), address(0xC001));
        handler = new StakingHandler(staking, token);
        for (uint256 i = 0; i < 3; i++) {
            address a = handler.actor(i);
            token.transfer(a, 1e24);
            vm.prank(a);
            token.approve(address(staking), type(uint256).max);
        }
        // Exercise every valid action before random exploration, preventing vacuous passes.
        for (uint256 i = 0; i < 3; i++) {
            handler.deposit(i, 500e6 - 1);
            handler.lock(i);
        }
        handler.settle(0, true);
        handler.settle(1, false);
        handler.claim();
        handler.request(0, 10e6 - 1);
        handler.cancel(0);
        handler.request(0, 10e6 - 1);
        handler.advance(uint32(48 hours));
        handler.withdraw(0);
    }

    function targetContracts() external view returns (address[] memory a) {
        a = new address[](1);
        a[0] = address(handler);
    }

    function targetSelectors() external view returns (FuzzSelector[] memory values) {
        values = new FuzzSelector[](1);
        bytes4[] memory s = new bytes4[](8);
        s[0] = handler.deposit.selector;
        s[1] = handler.lock.selector;
        s[2] = handler.settle.selector;
        s[3] = handler.request.selector;
        s[4] = handler.cancel.selector;
        s[5] = handler.withdraw.selector;
        s[6] = handler.claim.selector;
        s[7] = handler.advance.selector;
        values[0] = FuzzSelector(address(handler), s);
    }

    function excludeSelectors() external pure returns (FuzzSelector[] memory values) {}
    function targetArtifactSelectors() external pure returns (FuzzArtifactSelector[] memory values) {}
    function targetArtifacts() external pure returns (string[] memory values) {}
    function excludeArtifacts() external pure returns (string[] memory values) {}
    function targetSenders() external pure returns (address[] memory values) {}
    function excludeSenders() external pure returns (address[] memory values) {}
    function excludeContracts() external pure returns (address[] memory values) {}
    function targetInterfaces() external pure returns (FuzzInterface[] memory values) {}

    function invariantStakeConservation() public view {
        assertTrue(!handler.replayViolation());
        uint256 sum;
        for (uint256 i = 0; i < 3; i++) {
            address a = handler.actor(i);
            (uint256 free, uint256 bonds, uint256 pending, uint256 ready) = handler.model(a);
            uint256 t = staking.principal(a);
            sum += t;
            assertEq(t, free + bonds * 100e6 + pending);
            assertEq(staking.availableStake(a), free);
            assertEq(staking.pendingWithdrawal(a), pending);
            assertEq(staking.withdrawalReadyAt(a), ready);
            assertEq(staking.activeReviewCount(a), bonds);
            assertTrue(bonds <= 4);
            assertEq(staking.lockedStake(a), bonds * 100e6);
            assertTrue(staking.lockedStake(a) + pending <= t);
            uint256 observedLocks;
            for (uint256 j = 0; j < handler.recordCount(); j++) {
                (address reviewer, bool settled, bool timeout) = handler.records(j);
                (address actual, address beneficiary, ReviewerStaking.LockState state, bool actualTimeout) =
                    staking.locks(bytes32(j + 1));
                assertEq(actual, reviewer);
                assertEq(beneficiary, handler.BENEFICIARY());
                assertTrue(actualTimeout == timeout);
                assertEq(uint256(state), settled ? 2 : 1);
                if (!settled && reviewer == a) observedLocks++;
            }
            assertEq(observedLocks, bonds);
        }
        assertEq(staking.totalPrincipal(), sum);
        assertEq(handler.deposited(), sum + handler.withdrawn() + handler.slashed());
        assertEq(staking.totalSlashCredit(), handler.slashed() - handler.paid());
        assertEq(staking.slashCredit(handler.BENEFICIARY()), handler.slashed() - handler.paid());
        assertEq(token.balanceOf(address(staking)), sum + handler.slashed() - handler.paid());
        assertTrue(handler.slashed() <= handler.deposited());
        assertTrue(
            handler.deposits() > 0 && handler.settlements() > 0 && handler.withdrawals() > 0
                && handler.cancellations() > 0
        );
    }
}
