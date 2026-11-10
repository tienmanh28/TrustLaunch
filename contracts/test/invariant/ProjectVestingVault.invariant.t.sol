// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase, Vm} from "../TestBase.sol";
import {ProjectToken} from "../../src/ProjectToken.sol";
import {ProjectVestingVault} from "../../src/ProjectVestingVault.sol";
import {MilestoneEscrow} from "../../src/MilestoneEscrow.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {IERC20 as LegacyIERC20} from "../../src/interfaces/IERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface VestingInvariantVm {
    function getBlockTimestamp() external view returns (uint256);
}

contract VestingVaultHandler {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    VestingInvariantVm internal constant clockVm = VestingInvariantVm(address(vm));
    ProjectVestingVault public immutable vault;
    ProjectToken public immutable token;
    MilestoneEscrow public immutable escrow;
    uint256 public donated;
    uint256 public paid;
    uint256 public successfulClaims;
    bool public unexpected;

    constructor(ProjectVestingVault vault_, ProjectToken token_, MilestoneEscrow escrow_) {
        vault = vault_;
        token = token_;
        escrow = escrow_;
    }

    function advanceTime(uint64 seed) external {
        uint256 next = clockVm.getBlockTimestamp() + uint256(seed) % 201;
        uint256 limit = uint256(vault.end()) + 1_000;
        vm.warp(next < limit ? next : limit);
    }

    function claim(uint8 actorSeed) external {
        uint256 expected = vault.releasable();
        uint256 before = token.balanceOf(vault.beneficiary());
        address actor = actorSeed % 2 == 0 ? vault.beneficiary() : address(0xBAD);
        vm.prank(actor);
        (bool ok,) = address(vault).call(abi.encodeCall(vault.claim, ()));
        // Record unexpected failures rather than reverting a handler and letting fail_on_revert=false hide them.
        if (ok != (expected > 0)) unexpected = true;
        if (ok) {
            paid += expected;
            successfulClaims++;
            uint256 afterBalance = token.balanceOf(vault.beneficiary());
            if (afterBalance < before || afterBalance - before != expected) unexpected = true;
        }
    }

    function donate(uint256 seed) external {
        uint256 amount = seed % (vault.allocation() / 5 + 1);
        uint256 available = token.balanceOf(address(this));
        if (amount > available) amount = available;
        (bool ok, bytes memory result) = address(token).call(abi.encodeCall(token.transfer, (address(vault), amount)));
        if (!ok || result.length != 32 || !abi.decode(result, (bool))) unexpected = true;
        else donated += amount;
    }

    function attemptTamper(uint256 seed) external {
        bytes memory data;
        uint256 choice = seed % 4;
        if (choice == 0) data = abi.encodeWithSignature("setBeneficiary(address)", address(this));
        else if (choice == 1) data = abi.encodeWithSignature("revoke()");
        else if (choice == 2) data = abi.encodeWithSignature("withdraw(address,uint256)", address(this), 1);
        else data = abi.encodeCall(vault.fund, ());
        (bool ok,) = address(vault).call(data);
        if (ok) unexpected = true;
    }

    function pokeEscrow() external {
        vm.prank(vault.beneficiary());
        (bool ok,) = address(escrow).call(abi.encodeCall(escrow.withdrawReleasedFunds, ()));
        if (ok) unexpected = true;
    }
}

contract ProjectVestingVaultInvariantTest is TestBase {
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

    uint256 internal constant A = 1_000 * 1e18;
    uint256 internal constant GOAL = 1_000 * 1e6;
    address internal constant BENEFICIARY = address(0xBEEF);
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xCAFE);
    VestingInvariantVm internal constant clockVm = VestingInvariantVm(address(vm));
    ProjectToken internal token;
    MockUSDC internal funding;
    ProjectVestingVault internal vault;
    MilestoneEscrow internal escrow;
    VestingVaultHandler internal handler;
    address[] internal targets;

    function setUp() public {
        vm.warp(100);
        token = new ProjectToken("Invariant vesting fixture", "INV", 30 * A, address(this));
        vault = new ProjectVestingVault(IERC20(address(token)), BENEFICIARY, A, 1_000, 1_200, 2_000);
        token.approve(address(vault), A);
        vault.fund();
        funding = new MockUSDC(GOAL);
        MilestoneEscrow.MilestoneInput[] memory inputs = new MilestoneEscrow.MilestoneInput[](1);
        inputs[0] = MilestoneEscrow.MilestoneInput(GOAL, 30 days, keccak256("isolated-escrow"));
        escrow = new MilestoneEscrow(
            LegacyIERC20(address(funding)), CREATOR, REVIEWER, GOAL, 7 days, 1 days, 1 days, inputs
        );
        funding.approve(address(escrow), GOAL);
        escrow.contribute(GOAL);
        handler = new VestingVaultHandler(vault, token, escrow);
        token.transfer(address(handler), 10 * A);
        targets.push(address(handler));
    }

    function targetContracts() external view returns (address[] memory) {
        return targets;
    }

    function targetSelectors() external view returns (FuzzSelector[] memory values) {
        values = new FuzzSelector[](1);
        bytes4[] memory selectors = new bytes4[](5);
        selectors[0] = handler.advanceTime.selector;
        selectors[1] = handler.claim.selector;
        selectors[2] = handler.donate.selector;
        selectors[3] = handler.attemptTamper.selector;
        selectors[4] = handler.pokeEscrow.selector;
        values[0] = FuzzSelector(address(handler), selectors);
    }
    function excludeSelectors() external pure returns (FuzzSelector[] memory values) {}
    function targetArtifactSelectors() external pure returns (FuzzArtifactSelector[] memory values) {}
    function targetArtifacts() external pure returns (string[] memory values) {}
    function excludeArtifacts() external pure returns (string[] memory values) {}
    function targetSenders() external pure returns (address[] memory values) {}
    function excludeSenders() external pure returns (address[] memory values) {}
    function excludeContracts() external pure returns (address[] memory values) {}
    function targetInterfaces() external pure returns (FuzzInterface[] memory values) {}

    function invariantNoOverRelease() public view {
        assertTrue(vault.released() <= vault.vestedAmount(clockVm.getBlockTimestamp()));
        assertTrue(vault.vestedAmount(clockVm.getBlockTimestamp()) <= A);
        assertTrue(vault.released() <= vault.fundedAllocation());
    }

    function invariantImmutableAllocationBeneficiaryAndSchedule() public view {
        assertEq(vault.allocation(), A);
        assertEq(vault.beneficiary(), BENEFICIARY);
        assertEq(address(vault.asset()), address(token));
        assertEq(vault.start(), 1_000);
        assertEq(vault.cliff(), 1_200);
        assertEq(vault.end(), 2_000);
        assertTrue(vault.funded());
    }

    function invariantNoInflationOrDoubleRelease() public view {
        assertEq(vault.released(), handler.paid());
        assertEq(token.balanceOf(BENEFICIARY), vault.released());
        assertEq(token.balanceOf(address(vault)) + vault.released(), A + handler.donated());
        assertEq(token.totalSupply(), 30 * A);
    }

    function invariantUnexpectedCallsCannotBeHidden() public view {
        assertTrue(!handler.unexpected());
    }

    function invariantEscrowRemainsIsolated() public view {
        assertEq(address(escrow.fundingToken()), address(funding));
        assertEq(funding.balanceOf(address(escrow)), GOAL);
        assertEq(escrow.totalContributed(), GOAL);
        assertEq(escrow.totalCreatorWithdrawn(), 0);
        assertEq(escrow.totalRefunded(), 0);
        assertEq(escrow.creator(), CREATOR);
        assertEq(escrow.reviewer(), REVIEWER);
        assertEq(uint256(escrow.projectState()), uint256(MilestoneEscrow.ProjectState.Funding));
        assertEq(token.balanceOf(address(escrow)), 0);
    }

    function invariantVaultCannotDelegateItsLockedTokens() public view {
        assertEq(token.delegates(address(vault)), address(0));
    }

    function afterInvariant() public {
        if (clockVm.getBlockTimestamp() < vault.end()) vm.warp(vault.end());
        handler.claim(0);
        assertTrue(!handler.unexpected());
        assertTrue(handler.successfulClaims() > 0);
        assertEq(vault.released(), A);
        assertEq(token.balanceOf(BENEFICIARY), A);
        assertEq(token.balanceOf(address(vault)), handler.donated());
        vm.expectRevert(ProjectVestingVault.NothingToRelease.selector);
        vault.claim();
    }
}
