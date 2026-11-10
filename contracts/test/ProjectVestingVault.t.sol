// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {ProjectToken} from "../src/ProjectToken.sol";
import {ProjectVestingVault} from "../src/ProjectVestingVault.sol";
import {ReentrancyGuard} from "../src/libraries/ReentrancyGuard.sol";
import {StakingFaultToken} from "./mocks/StakingFaultToken.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

interface VestingTestVm {
    function getNonce(address account) external view returns (uint64);
    function computeCreateAddress(address deployer, uint256 nonce) external pure returns (address);
    function deal(address account, uint256 amount) external;
}

contract FundingObservationProbe {
    error UnverifiedFundingInactive();

    function inspect(ProjectVestingVault vault) external view {
        require(!vault.funded() && vault.fundedAllocation() == 0, "premature funding state");
        revert UnverifiedFundingInactive();
    }
}

contract ProjectVestingVaultTest is TestBase {
    uint256 internal constant A = 1_000 * 1e18;
    uint64 internal constant START = 1_000;
    uint64 internal constant CLIFF = 1_200;
    uint64 internal constant END = 2_000;
    address internal constant BENEFICIARY = address(0xBEEF);
    address internal constant OTHER = address(0xCAFE);
    VestingTestVm internal constant vaultVm = VestingTestVm(address(vm));
    ProjectToken internal token;
    ProjectVestingVault internal vault;

    event Funded(address indexed funder, uint256 amount);
    event Claimed(address indexed caller, address indexed beneficiary, uint256 amount, uint256 totalReleased);

    function setUp() public {
        vm.warp(100);
        token = new ProjectToken("Vesting fixture", "VEST", 100 * A, address(this));
        vault = _deploy(IERC20(address(token)), A, START, CLIFF, END);
    }

    function testDeploymentIsImmutableAndInitiallyUnfunded() public view {
        assertEq(address(vault.asset()), address(token));
        assertEq(vault.beneficiary(), BENEFICIARY);
        assertEq(vault.allocation(), A);
        assertEq(vault.start(), START);
        assertEq(vault.cliff(), CLIFF);
        assertEq(vault.end(), END);
        assertTrue(!vault.funded());
        assertEq(vault.fundedAllocation(), 0);
        assertEq(vault.released(), 0);
        assertEq(vault.releasable(), 0);
        assertEq(vault.vestedAmount(type(uint256).max), 0);
    }

    function testInvalidAssetAndBeneficiary() public {
        // Same arguments as _deploy (BENEFICIARY); `try` needs the `new` expression itself, not the helper.
        try new ProjectVestingVault(IERC20(address(0)), BENEFICIARY, A, START, CLIFF, END) {
            revert("vault accepted zero asset");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectVestingVault.InvalidAsset.selector));
        }
        try new ProjectVestingVault(IERC20(OTHER), BENEFICIARY, A, START, CLIFF, END) {
            revert("vault accepted codeless asset");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectVestingVault.InvalidAsset.selector));
        }
        try new ProjectVestingVault(IERC20(address(token)), address(0), A, START, CLIFF, END) {
            revert("vault accepted zero beneficiary");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectVestingVault.InvalidBeneficiary.selector));
        }
        address predicted = vaultVm.computeCreateAddress(address(this), vaultVm.getNonce(address(this)));
        try new ProjectVestingVault(IERC20(address(token)), predicted, A, START, CLIFF, END) {
            revert("vault accepted itself as beneficiary");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectVestingVault.InvalidBeneficiary.selector));
        }
    }

    function testZeroAllocationReverts() public {
        vm.expectRevert(ProjectVestingVault.InvalidAllocation.selector);
        _deploy(IERC20(address(token)), 0, START, CLIFF, END);
    }

    function testInvalidSchedules() public {
        uint64[5] memory starts = [uint64(100), START, START, START, START];
        uint64[5] memory cliffs = [CLIFF, START, CLIFF, START - 1, END + 1];
        uint64[5] memory ends = [END, START, START - 1, END, END];
        for (uint256 i; i < starts.length; ++i) {
            vm.expectRevert(ProjectVestingVault.InvalidSchedule.selector);
            _deploy(IERC20(address(token)), A, starts[i], cliffs[i], ends[i]);
        }
        vm.expectRevert(ProjectVestingVault.InvalidSchedule.selector);
        _deploy(IERC20(address(token)), A, 99, CLIFF, END);
    }

    function testFundingOnceEmitsExactReceipt() public {
        token.approve(address(vault), A);
        vm.expectEmit(true, false, false, true, address(vault));
        emit Funded(address(this), A);
        vault.fund();
        assertTrue(vault.funded());
        assertEq(vault.fundedAllocation(), A);
        assertEq(token.balanceOf(address(vault)), A);
        assertEq(token.balanceOf(address(this)), 99 * A);
        assertEq(token.allowance(address(this), address(vault)), 0);
        vm.expectRevert(ProjectVestingVault.AlreadyFunded.selector);
        vault.fund();
    }

    function testFundingNeedsAllowanceAndFullBalance() public {
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(vault), 0, A));
        vault.fund();
        token.transfer(OTHER, token.balanceOf(address(this)) - (A - 1));
        token.approve(address(vault), A);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, address(this), A - 1, A));
        vault.fund();
        assertTrue(!vault.funded());
        assertEq(token.allowance(address(this), address(vault)), A);
        assertEq(token.balanceOf(address(vault)), 0);
    }

    function testFundingRaceOnlyUsesWinningCallersOwnTokens() public {
        token.transfer(OTHER, A);
        token.approve(address(vault), A);
        vm.prank(OTHER);
        token.approve(address(vault), A);
        vm.prank(OTHER);
        vault.fund();
        vm.expectRevert(ProjectVestingVault.AlreadyFunded.selector);
        vault.fund();
        assertEq(token.allowance(address(this), address(vault)), A);
        assertEq(token.balanceOf(address(this)), 99 * A);
        assertEq(token.balanceOf(OTHER), 0);
    }

    function testFundingStrictlyBeforeStart() public {
        token.approve(address(vault), A);
        vm.warp(START - 1);
        vault.fund();
        ProjectVestingVault missed = _deploy(IERC20(address(token)), A, START, CLIFF, END);
        token.approve(address(missed), A);
        vm.warp(START);
        vm.expectRevert(ProjectVestingVault.FundingWindowClosed.selector);
        missed.fund();
        vm.warp(END + 1);
        vm.expectRevert(ProjectVestingVault.FundingWindowClosed.selector);
        missed.fund();
        assertTrue(!missed.funded());
        assertEq(missed.vestedAmount(END + 1), 0);
    }

    function testDirectTransfersCannotActivateFundingOrIncreaseAllocation() public {
        token.transfer(address(vault), A + 7);
        assertTrue(!vault.funded());
        assertEq(vault.vestedAmount(END), 0);
        vm.expectRevert(ProjectVestingVault.NotFunded.selector);
        vault.claim();
        _fund();
        assertEq(token.balanceOf(address(vault)), 2 * A + 7);
        assertEq(vault.fundedAllocation(), A);
        vm.warp(END);
        vault.claim();
        assertEq(token.balanceOf(BENEFICIARY), A);
        assertEq(token.balanceOf(address(vault)), A + 7);
        token.transfer(address(vault), 10);
        assertEq(vault.releasable(), 0);
        assertEq(vault.allocation(), A);
    }

    function testBeforeCliffAndExactlyAtCliffCatchUp() public {
        _fund();
        assertEq(vault.vestedAmount(START - 1), 0);
        assertEq(vault.vestedAmount(START), 0);
        vm.warp(CLIFF - 1);
        assertEq(vault.releasable(), 0);
        vm.expectRevert(ProjectVestingVault.NothingToRelease.selector);
        vault.claim();
        vm.warp(CLIFF);
        assertEq(vault.releasable(), A / 5);
        vault.claim();
        assertEq(vault.released(), A / 5);
    }

    function testPartialRepeatedClaimsAndFullEndRelease() public {
        _fund();
        vm.warp(CLIFF);
        vm.expectEmit(true, true, false, true, address(vault));
        emit Claimed(OTHER, BENEFICIARY, A / 5, A / 5);
        vm.prank(OTHER);
        vault.claim();
        assertEq(token.balanceOf(OTHER), 0);
        vm.expectRevert(ProjectVestingVault.NothingToRelease.selector);
        vault.claim();
        vm.warp(1_500);
        assertEq(vault.releasable(), 3 * A / 10);
        vault.claim();
        assertEq(vault.released(), A / 2);
        vm.warp(END - 1);
        assertEq(vault.vestedAmount(END - 1), A * 999 / 1_000);
        vm.warp(END);
        assertEq(vault.releasable(), A / 2);
        vault.claim();
        assertEq(token.balanceOf(BENEFICIARY), A);
        assertEq(vault.released(), A);
        assertEq(token.balanceOf(address(vault)), 0);
        vm.warp(END + 1);
        vm.expectRevert(ProjectVestingVault.NothingToRelease.selector);
        vault.claim();
        assertEq(vault.vestedAmount(type(uint256).max), A);
    }

    function testCliffAtStartAndAtEnd() public {
        ProjectVestingVault linear = _deploy(IERC20(address(token)), A, START, START, END);
        ProjectVestingVault timelocked = _deploy(IERC20(address(token)), A, START, END, END);
        token.approve(address(linear), A);
        linear.fund();
        token.approve(address(timelocked), A);
        timelocked.fund();
        assertEq(linear.vestedAmount(START), 0);
        assertEq(linear.vestedAmount(START + 1), A / 1_000);
        assertEq(timelocked.vestedAmount(END - 1), 0);
        vm.warp(END);
        assertEq(timelocked.releasable(), A);
        timelocked.claim();
    }

    function testRoundingDustReleasedAtEnd() public {
        ProjectVestingVault small = _deploy(IERC20(address(token)), 7, START, START, START + 3);
        token.approve(address(small), 7);
        small.fund();
        vm.warp(START + 1);
        small.claim();
        assertEq(small.released(), 2);
        vm.warp(START + 2);
        small.claim();
        assertEq(small.released(), 4);
        vm.warp(START + 3);
        small.claim();
        assertEq(small.released(), 7);
    }

    function testCannotChangeBeneficiaryRevokeRescueDelegateOrWithdrawToCaller() public {
        _fund();
        bytes[5] memory calls = [
            abi.encodeWithSignature("setBeneficiary(address)", OTHER),
            abi.encodeWithSignature("revoke()"),
            abi.encodeWithSignature("rescueERC20(address,uint256)", address(token), A),
            abi.encodeWithSignature("delegate(address)", OTHER),
            abi.encodeWithSignature("withdraw(address,uint256)", OTHER, A)
        ];
        for (uint256 i; i < calls.length; ++i) {
            vm.prank(OTHER);
            (bool ok,) = address(vault).call(calls[i]);
            assertTrue(!ok);
        }
        assertEq(vault.beneficiary(), BENEFICIARY);
        assertEq(vault.allocation(), A);
        assertEq(token.balanceOf(OTHER), 0);
        assertEq(token.getVotes(BENEFICIARY), 0);
        assertEq(token.delegates(address(vault)), address(0));
    }

    function testNativeTransferRejected() public {
        vaultVm.deal(address(this), 1);
        (bool ok,) = address(vault).call{value: 1}("");
        assertTrue(!ok);
    }

    function testIncomingDelegationDoesNotActivateLockedTokens() public {
        _fund();
        token.delegate(address(vault));
        assertEq(token.getVotes(address(vault)), 99 * A);
        assertEq(token.delegates(address(vault)), address(0));
        assertEq(token.balanceOf(address(vault)), A);
    }

    function testFalseMalformedFeeInflationAndNoOpFundingFailAtomically() public {
        uint256[8] memory modes = [uint256(1), 3, 4, 5, 8, 9, 10, 11];
        for (uint256 i; i < modes.length; ++i) {
            (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
            fault.configure(modes[i], address(0), "");
            _expectFault(modes[i], address(fault));
            subject.fund();
            fault.configure(0, address(0), "");
            assertTrue(!subject.funded());
            assertEq(subject.released(), 0);
            assertEq(fault.balanceOf(address(subject)), 0);
            assertEq(fault.balanceOf(address(this)), A + 1);
            assertEq(fault.allowance(address(this), address(subject)), A);
            subject.fund();
            assertTrue(subject.funded());
        }
    }

    function testOutgoingFeesNoOpsAndTransferErrorsRollBackReleased() public {
        uint256[8] memory modes = [uint256(1), 3, 4, 5, 8, 9, 10, 11];
        for (uint256 i; i < modes.length; ++i) {
            (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
            subject.fund();
            vm.warp(CLIFF);
            fault.configure(modes[i], address(0), "");
            _expectFault(modes[i], address(fault));
            subject.claim();
            fault.configure(0, address(0), "");
            assertEq(subject.released(), 0);
            assertEq(fault.balanceOf(address(subject)), A);
            assertEq(fault.balanceOf(BENEFICIARY), 0);
            subject.claim();
            assertEq(subject.released(), A / 5);
        }
    }

    function testNoReturnTokenSupported() public {
        (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
        fault.configure(2, address(0), "");
        subject.fund();
        vm.warp(END);
        subject.claim();
        assertEq(subject.released(), A);
        assertEq(fault.balanceOf(BENEFICIARY), A);
    }

    function testBalanceQueryFailureFailsClosed() public {
        (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
        fault.configure(6, address(0), "");
        vm.expectRevert(bytes(""));
        subject.fund();
        assertTrue(!subject.funded());
        fault.configure(0, address(0), "");
        subject.fund();
        vm.warp(CLIFF);
        fault.configure(6, address(0), "");
        vm.expectRevert(bytes(""));
        subject.claim();
        assertEq(subject.released(), 0);
    }

    function testFundAndClaimShareReentrancyGuard() public {
        for (uint256 i; i < 2; ++i) {
            (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
            bytes memory callback = i == 0 ? abi.encodeCall(subject.fund, ()) : abi.encodeCall(subject.claim, ());
            fault.configure(7, address(subject), callback);
            subject.fund();
            assertEq(uint32(fault.callbackError()), uint32(ReentrancyGuard.ReentrantCall.selector));
            vm.warp(CLIFF);
            subject.claim();
            assertEq(uint32(fault.callbackError()), uint32(ReentrancyGuard.ReentrantCall.selector));
            assertEq(subject.released(), A / 5);
            assertEq(fault.balanceOf(BENEFICIARY), A / 5);
        }
    }

    function testFundingCallbackCannotObserveUnverifiedAllocationAsActive() public {
        (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(A);
        FundingObservationProbe probe = new FundingObservationProbe();
        fault.configure(7, address(probe), abi.encodeCall(probe.inspect, (subject)));
        subject.fund();
        assertEq(uint32(fault.callbackError()), uint32(FundingObservationProbe.UnverifiedFundingInactive.selector));
        assertTrue(subject.funded());
        assertEq(subject.fundedAllocation(), A);
    }

    function testFullWidthAllocationMathDoesNotOverflow() public {
        (StakingFaultToken fault, ProjectVestingVault subject) = _faultVault(type(uint256).max - 1);
        subject.fund();
        assertEq(subject.vestedAmount(1_500), (type(uint256).max - 1) / 2);
        vm.warp(END);
        subject.claim();
        assertEq(fault.balanceOf(BENEFICIARY), type(uint256).max - 1);
    }

    function testFuzzVestedFormulaAcrossAllocationsAndTimes(
        uint256 amount,
        uint64 durationSeed,
        uint64 cliffSeed,
        uint256 timeSeed
    ) public {
        amount = amount == 0 ? 1 : amount;
        uint256 duration = 1 + uint256(durationSeed) % (type(uint64).max - START);
        uint64 end_ = SafeCast.toUint64(START + duration);
        uint64 cliff_ = SafeCast.toUint64(START + uint256(cliffSeed) % (duration + 1));
        StakingFaultToken asset = new StakingFaultToken();
        asset.mint(address(this), amount);
        ProjectVestingVault subject = _deploy(IERC20(address(asset)), amount, START, cliff_, end_);
        asset.approve(address(subject), amount);
        subject.fund();
        uint256 timestamp = START - 1 + timeSeed % (duration + 3);
        uint256 expected;
        if (timestamp >= end_) {
            expected = amount;
        } else if (timestamp >= cliff_) {
            uint256 elapsed = timestamp - START;
            // Independent quotient/remainder decomposition avoids a shared Math.mulDiv oracle.
            expected = (amount / duration) * elapsed + ((amount % duration) * elapsed) / duration;
        }
        assertEq(subject.vestedAmount(timestamp), expected);
        assertTrue(expected <= amount);
    }

    function testFuzzMonotonicPartialClaims(
        uint208 allocationSeed,
        uint32 durationSeed,
        uint32 cliffSeed,
        uint256[8] memory steps
    ) public {
        uint256 amount = allocationSeed == 0 ? 1 : allocationSeed;
        uint256 duration = 1 + uint256(durationSeed) % 30 days;
        uint64 end_ = SafeCast.toUint64(START + duration);
        uint64 cliff_ = SafeCast.toUint64(START + uint256(cliffSeed) % (duration + 1));
        ProjectToken asset = new ProjectToken("Claim sequence fixture", "SEQ", amount, address(this));
        ProjectVestingVault subject = _deploy(IERC20(address(asset)), amount, START, cliff_, end_);
        asset.approve(address(subject), amount);
        subject.fund();
        uint256 elapsed;
        for (uint256 i; i < steps.length; ++i) {
            elapsed += steps[i] % (duration + 1);
            if (elapsed > duration) elapsed = duration;
            vm.warp(START + elapsed);
            uint256 before = subject.released();
            uint256 available = subject.releasable();
            if (available == 0) {
                vm.expectRevert(ProjectVestingVault.NothingToRelease.selector);
                subject.claim();
            } else {
                subject.claim();
            }
            assertEq(subject.released(), before + available);
            assertEq(asset.balanceOf(BENEFICIARY), subject.released());
            assertTrue(subject.released() <= subject.vestedAmount(START + elapsed));
        }
        vm.warp(end_);
        if (subject.releasable() > 0) subject.claim();
        assertEq(subject.released(), amount);
        assertEq(asset.balanceOf(BENEFICIARY), amount);
    }

    function testFuzzDonationsNeverInflateAllocation(uint128 amountSeed, uint128 excess) public {
        uint256 amount = uint256(amountSeed) + 1;
        ProjectToken asset = new ProjectToken("Donation fixture", "DON", amount + excess, address(this));
        ProjectVestingVault subject = _deploy(IERC20(address(asset)), amount, START, CLIFF, END);
        asset.transfer(address(subject), excess);
        asset.approve(address(subject), amount);
        subject.fund();
        vm.warp(END);
        subject.claim();
        assertEq(subject.allocation(), amount);
        assertEq(subject.released(), amount);
        assertEq(asset.balanceOf(BENEFICIARY), amount);
        assertEq(asset.balanceOf(address(subject)), excess);
    }

    function _fund() internal {
        token.approve(address(vault), A);
        vault.fund();
    }

    function _deploy(IERC20 asset, uint256 amount, uint64 start_, uint64 cliff_, uint64 end_)
        internal
        returns (ProjectVestingVault)
    {
        return new ProjectVestingVault(asset, BENEFICIARY, amount, start_, cliff_, end_);
    }

    function _faultVault(uint256 amount) internal returns (StakingFaultToken fault, ProjectVestingVault subject) {
        vm.warp(100);
        fault = new StakingFaultToken();
        fault.mint(address(this), amount + 1);
        subject = _deploy(IERC20(address(fault)), amount, START, CLIFF, END);
        fault.approve(address(subject), amount);
    }

    function _expectFault(uint256 mode, address asset) internal {
        if (mode == 1 || mode == 3) {
            vm.expectRevert(abi.encodeWithSelector(SafeERC20.SafeERC20FailedOperation.selector, asset));
        } else if (mode == 11) {
            vm.expectRevert(abi.encodeWithSignature("Error(string)", "transfer fault"));
        } else {
            vm.expectRevert(ProjectVestingVault.UnexpectedTokenBalanceChange.selector);
        }
    }
}
