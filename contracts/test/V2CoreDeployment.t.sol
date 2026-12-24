// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {ReviewCoordinator} from "../src/ReviewCoordinator.sol";
import {ReviewerStaking} from "../src/ReviewerStaking.sol";
import {V2CoreDeployment} from "../src/V2CoreDeployment.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

interface VmDeploy {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }

    function snapshotState() external returns (uint256);
    function revertToState(uint256 id) external returns (bool);
    function setNonceUnsafe(address account, uint64 nonce) external;
    function computeCreateAddress(address deployer, uint256 nonce) external pure returns (address);
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function getNonce(address account) external view returns (uint64);
}

contract EighteenDecimals {
    function decimals() external pure returns (uint8) {
        return 18;
    }
}

/// @dev Uses the CREATE opcode directly: forge may turn `new X()` in a test into an unmetered cheatcode.
contract RawFactory {
    function make(bytes calldata initcode) external returns (address made) {
        bytes memory code = initcode;
        assembly ("memory-safe") {
            made := create(0, add(code, 32), mload(code))
            if iszero(made) {
                returndatacopy(0, 0, returndatasize())
                revert(0, returndatasize())
            }
        }
    }
}

contract V2CoreDeploymentTest is TestBase {
    VmDeploy private constant vmx = VmDeploy(address(vm));
    uint256 private constant EIP3860_INITCODE_LIMIT = 49_152;
    uint256 private constant EIP170_CODE_LIMIT = 24_576;

    MockUSDC private token;
    RawFactory private factory;

    function setUp() public {
        token = new MockUSDC(1e18);
        factory = new RawFactory();
    }

    function _initcode(IERC20 asset) private pure returns (bytes memory) {
        return abi.encodePacked(type(V2CoreDeployment).creationCode, abi.encode(asset));
    }

    function _deploy() private returns (V2CoreDeployment) {
        return V2CoreDeployment(factory.make(_initcode(token)));
    }

    function _next() private view returns (address core, address reg, address coo, address stk) {
        core = vmx.computeCreateAddress(address(factory), vmx.getNonce(address(factory)));
        reg = vmx.computeCreateAddress(core, 1);
        coo = vmx.computeCreateAddress(core, 2);
        stk = vmx.computeCreateAddress(coo, 1);
    }

    function test_LinksAddressesAndEvent() public {
        (address core, address reg, address coo, address stk) = _next();
        vmx.recordLogs();
        V2CoreDeployment d = _deploy();
        assertEq(address(d), core);
        assertEq(address(d.registry()), reg);
        assertEq(address(d.coordinator()), coo);
        assertEq(address(d.staking()), stk);
        assertEq(address(d.registry().fundingToken()), address(token));
        assertEq(address(d.coordinator().registry()), reg);
        assertEq(address(d.coordinator().token()), address(token));
        assertEq(address(d.coordinator().staking()), stk);
        assertEq(d.staking().coordinator(), coo);
        assertEq(address(d.staking().token()), address(token));
        assertEq(d.registry().projectCount(), 0);

        VmDeploy.Log[] memory logs = vmx.getRecordedLogs();
        assertEq(logs.length, 1);
        assertEq(logs[0].emitter, core);
        assertEq(logs[0].topics[0], keccak256("V2CoreDeployed(address,address,address,address)"));
        assertEq(logs[0].topics[1], bytes32(uint256(uint160(reg))));
        assertEq(logs[0].topics[2], bytes32(uint256(uint160(coo))));
        assertEq(logs[0].topics[3], bytes32(uint256(uint160(stk))));
        assertEq(abi.decode(logs[0].data, (address)), address(token));
    }

    /// Same addresses, two creators: the helper contract, then separate transactions from an EOA-like sender.
    /// Every byte, immutables included, must match.
    function test_ChildrenRuntimeIdenticalToSeparateDeployment() public {
        uint256 clean = vmx.snapshotState();
        V2CoreDeployment d = _deploy();
        address core = address(d);
        address reg = address(d.registry());
        address coo = address(d.coordinator());
        address stk = address(d.staking());
        bytes32 regHash = reg.codehash;
        bytes32 cooHash = coo.codehash;
        bytes32 stkHash = stk.codehash;
        bytes32 policy = d.coordinator().policyHash();

        assertTrue(vmx.revertToState(clean));
        assertEq(reg.code.length, 0);
        assertEq(coo.code.length, 0);
        assertEq(stk.code.length, 0);

        vmx.setNonceUnsafe(core, 1);
        vm.prank(core);
        ProjectRegistry separateReg = new ProjectRegistry(token);
        vm.prank(core);
        ReviewCoordinator separateCoo = new ReviewCoordinator(separateReg);
        assertEq(address(separateReg), reg);
        assertEq(address(separateCoo), coo);
        assertEq(address(separateCoo.staking()), stk);
        assertEq(reg.codehash, regHash);
        assertEq(coo.codehash, cooHash);
        assertEq(stk.codehash, stkHash);
        assertEq(separateCoo.policyHash(), policy);
    }

    function test_SizesWithinEip3860AndEip170() public {
        uint256 initcode = type(V2CoreDeployment).creationCode.length + 32;
        assertTrue(initcode <= EIP3860_INITCODE_LIMIT);
        V2CoreDeployment d = _deploy();
        assertTrue(address(d).code.length <= EIP170_CODE_LIMIT);
        assertTrue(address(d.registry()).code.length <= EIP170_CODE_LIMIT);
        assertTrue(address(d.coordinator()).code.length <= EIP170_CODE_LIMIT);
    }

    /// F1 with two transactions: a project aimed at the future Coordinator slips in and is never bound.
    function test_TwoTransactions_OutsiderSlipsInBetween() public {
        address future = vmx.computeCreateAddress(address(factory), vmx.getNonce(address(factory)) + 1);
        ProjectRegistry reg =
            ProjectRegistry(factory.make(abi.encodePacked(type(ProjectRegistry).creationCode, abi.encode(token))));
        MilestoneEscrow slipped = _create(reg, future, "slipped");
        ReviewCoordinator coo =
            ReviewCoordinator(factory.make(abi.encodePacked(type(ReviewCoordinator).creationCode, abi.encode(reg))));
        assertEq(address(coo), future);
        assertEq(slipped.reviewer(), address(coo));
        assertEq(slipped.enrollmentRegistry(), address(0));
        assertEq(reg.projectCount(), 1);
    }

    /// The same attempt against the atomic deployment: before it there is no Registry, after it every project
    /// that names the Coordinator is bound to the enrollment check.
    function test_Atomic_OutsiderCannotSlipIn() public {
        (, address reg, address coo,) = _next();
        (bool ok, bytes memory data) = reg.call(abi.encodeCall(ProjectRegistry.createProject, (_input(coo, "early"))));
        assertTrue(ok && data.length == 0); // a call to an empty address does nothing
        assertEq(reg.code.length, 0);

        V2CoreDeployment d = _deploy();
        assertEq(address(d.registry()), reg);
        assertEq(address(d.coordinator()), coo);
        assertEq(d.registry().projectCount(), 0);

        MilestoneEscrow first = _create(d.registry(), coo, "first");
        assertEq(first.enrollmentRegistry(), reg);
        token.faucet();
        token.approve(address(first), 1e6);
        try first.contribute(1e6) {
            revert("contribution accepted before enrollment");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(MilestoneEscrow.EnrollmentRequired.selector));
        }
    }

    function test_RegistryStepFails_NothingRemains() public {
        (address core, address reg, address coo, address stk) = _next();
        try factory.make(_initcode(IERC20(address(0xdead)))) {
            revert("accepted a token without code");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectRegistry.InvalidFundingToken.selector));
        }
        _assertEmpty(core, reg, coo, stk);
    }

    /// The Registry accepts this token; Staking, created last and deepest, refuses it.
    function test_StakingStepFails_RegistryIsRolledBack() public {
        IERC20 wrong = IERC20(address(new EighteenDecimals()));
        assertTrue(address(new ProjectRegistry(wrong)).code.length != 0);
        (address core, address reg, address coo, address stk) = _next();
        try factory.make(_initcode(wrong)) {
            revert("accepted an 18-decimal token");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ReviewerStaking.UnsupportedToken.selector));
        }
        _assertEmpty(core, reg, coo, stk);
    }

    /// Runs out of gas at many depths, including after the Registry already exists: nothing may remain.
    function test_OutOfGasAtAnyStage_NothingRemains() public {
        (address core, address reg, address coo, address stk) = _next();
        bytes memory call_ = abi.encodeCall(RawFactory.make, (_initcode(token)));
        // Climb in 250k steps: every budget below the full cost stops at a different point of the
        // constructor (Registry, Coordinator, nested Staking, code deposit) and must leave nothing.
        uint256 budget = 250_000;
        uint256 failures;
        bool ok;
        while (!ok && budget <= 20_000_000) {
            (ok,) = address(factory).call{gas: budget}(call_);
            if (!ok) {
                _assertEmpty(core, reg, coo, stk);
                ++failures;
                budget += 250_000;
            }
        }
        assertTrue(ok);
        assertTrue(failures > 30);
        assertTrue(core.code.length != 0 && reg.code.length != 0 && coo.code.length != 0 && stk.code.length != 0);
    }

    function test_NoEtherNoFallback() public {
        V2CoreDeployment d = _deploy();
        (bool paid,) = address(d).call{value: 1}("");
        assertTrue(!paid);
        (bool unknown,) = address(d).call(abi.encodeWithSignature("transferOwnership(address)", address(this)));
        assertTrue(!unknown);
        bytes memory code = _initcode(token);
        address funded;
        assembly ("memory-safe") {
            funded := create(1, add(code, 32), mload(code))
        }
        assertEq(funded, address(0));
    }

    function _assertEmpty(address core, address reg, address coo, address stk) private view {
        assertEq(core.code.length + reg.code.length + coo.code.length + stk.code.length, 0);
        assertEq(uint256(vmx.getNonce(core)) + vmx.getNonce(reg) + vmx.getNonce(coo) + vmx.getNonce(stk), 0);
    }

    function _create(ProjectRegistry reg, address reviewer, string memory slug) private returns (MilestoneEscrow) {
        (, address escrow) = reg.createProject(_input(reviewer, slug));
        return MilestoneEscrow(escrow);
    }

    function _input(address reviewer, string memory slug) private view returns (ProjectRegistry.ProjectInput memory i) {
        i.slug = slug;
        i.metadataHash = keccak256("metadata");
        i.metadataURI = "ipfs://metadata";
        i.reviewer = reviewer;
        i.fundingGoal = 1e6;
        i.fundingDeadline = uint64(block.timestamp + 3 days);
        i.reviewPeriod = 48 hours;
        i.retryPeriod = 48 hours;
        i.milestones = new MilestoneEscrow.MilestoneInput[](1);
        i.milestones[0] = MilestoneEscrow.MilestoneInput(1e6, uint64(block.timestamp + 11 days), keccak256("c"));
    }
}
