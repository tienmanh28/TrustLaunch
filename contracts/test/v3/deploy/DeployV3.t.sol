// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import {DeployV3} from "../../../script/v3/DeployV3.s.sol";
import {MockUSDC} from "../../../src/mocks/MockUSDC.sol";
import {AppealCourt} from "../../../src/v3/AppealCourt.sol";
import {CredentialNFT} from "../../../src/v3/CredentialNFT.sol";
import {IMilestoneEscrow} from "../../../src/v3/interfaces/IMilestoneEscrow.sol";
import {IProjectRegistry} from "../../../src/v3/interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {ProjectRegistry} from "../../../src/v3/ProjectRegistry.sol";
import {ReviewCoordinator} from "../../../src/v3/ReviewCoordinator.sol";
import {ReviewerPool} from "../../../src/v3/ReviewerPool.sol";
import {MockWrapper} from "../base/MockWrapper.sol";
import {V3Base} from "../base/V3Base.sol";

/// @dev Same script, with the mocks of this test in the table instead of the real token and wrapper.
contract DeployV3Harness is DeployV3 {
    Pins private _table;

    function setPins(Pins calldata p) external {
        _table = p;
    }

    function pins() public view override returns (Pins memory) {
        return _table;
    }

    function isAnvil(bytes memory clientVersion) external pure returns (bool) {
        return _isAnvil(clientVersion);
    }
}

/// @notice Section 8.3 of the spec: five transactions, addresses from the nonce, a shifted nonce fails safely.
contract DeployV3Test is V3Base {
    DeployV3Harness internal script;
    address internal deployer = address(0xDE9107);

    /// @dev What the four earlier creations left behind when the registry could not be created.
    struct Broken {
        ReviewerPool pool;
        ReviewCoordinator coordinator;
        AppealCourt court;
    }

    function setUp() public {
        vm.warp(1_800_000_000);
        token = new MockUSDC(1_000_000_000 * UNIT);
        wrapper = _newWrapper();
        script = new DeployV3Harness();
        script.setPins(_goodPins());
        vmx.deal(deployer, 10 ether);
    }

    function _goodPins() private view returns (DeployV3.Pins memory) {
        return DeployV3.Pins(
            block.chainid, address(token), address(token).codehash, address(wrapper), address(wrapper).codehash
        );
    }

    function test_fiveCreationsAtTheAnnouncedAddresses() public {
        uint256 nonce = vmx.getNonce(deployer);
        DeployV3.Deployment memory d = script.deploy(IERC20(address(token)), address(wrapper), deployer, nonce);
        assertEq(uint256(vmx.getNonce(deployer)), nonce + 5);
        assertEq(address(d.pool), vmx.computeCreateAddress(deployer, nonce));
        assertEq(address(d.coordinator), vmx.computeCreateAddress(deployer, nonce + 1));
        assertEq(address(d.court), vmx.computeCreateAddress(deployer, nonce + 2));
        assertEq(address(d.registry), vmx.computeCreateAddress(deployer, nonce + 3));
        assertEq(address(d.credential), vmx.computeCreateAddress(deployer, nonce + 4));
        assertEq(address(d.credential.registry()), address(d.registry));
    }

    function test_refusesAnUnexpectedNonce() public {
        uint256 nonce = vmx.getNonce(deployer);
        vm.expectRevert(abi.encodeWithSelector(DeployV3.UnexpectedNonce.selector, nonce + 1, nonce));
        script.deploy(IERC20(address(token)), address(wrapper), deployer, nonce + 1);
    }

    function test_refusesAnotherChain() public {
        DeployV3.Pins memory p = _goodPins();
        p.chainId += 1;
        script.setPins(p);
        _refused(
            abi.encodeWithSelector(DeployV3.WrongChain.selector, p.chainId, block.chainid),
            address(token),
            address(wrapper)
        );
    }

    /// @dev D-1 of the review: a wrapper with the right functions but another owner. Same code, another address.
    function test_refusesALookAlikeWrapperOrToken() public {
        address twin = address(_newWrapper());
        _refused(abi.encodeWithSelector(DeployV3.WrongAddress.selector, address(wrapper), twin), address(token), twin);
        address coin = address(new MockUSDC(1));
        _refused(abi.encodeWithSelector(DeployV3.WrongAddress.selector, address(token), coin), coin, address(wrapper));
    }

    /// @dev The right address, but not the code that was reviewed there.
    function test_refusesOtherCodeAtTheRightAddress() public {
        DeployV3.Pins memory p = _goodPins();
        bytes32 good = p.tokenCodeHash;
        p.tokenCodeHash = keccak256("other token code");
        script.setPins(p);
        _refused(
            abi.encodeWithSelector(DeployV3.WrongCode.selector, address(token), p.tokenCodeHash, good),
            address(token),
            address(wrapper)
        );
        p.tokenCodeHash = good;
        good = p.wrapperCodeHash;
        p.wrapperCodeHash = keccak256("other wrapper code");
        script.setPins(p);
        _refused(
            abi.encodeWithSelector(DeployV3.WrongCode.selector, address(wrapper), p.wrapperCodeHash, good),
            address(token),
            address(wrapper)
        );
    }

    function _refused(bytes memory reason, address coin, address randomness) private {
        uint256 nonce = vmx.getNonce(deployer);
        vm.expectRevert(reason);
        script.deploy(IERC20(coin), randomness, deployer, nonce);
        assertEq(uint256(vmx.getNonce(deployer)), nonce);
    }

    /// @dev The committed table, written out a second time so that nobody changes it by accident.
    function test_committedTable() public {
        DeployV3.Pins memory p = new DeployV3().pins();
        assertEq(p.chainId, 11155111);
        assertEq(p.token, 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609);
        assertEq(p.tokenCodeHash, 0x357a639f5c7ad1b6865cff2adbce767cb1fda50dc04b72e550a941bffb9d187a);
        assertEq(p.wrapper, 0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1);
        assertEq(p.wrapperCodeHash, 0x079cd722dd7b8789bdb5f313d032e4f8fe66bb75e93f07acd6ec33b50d1dc42b);
    }

    function test_onlyAnvilCountsAsLocal() public view {
        assertTrue(script.isAnvil("anvil/v1.8.4"));
        assertTrue(!script.isAnvil("Geth/v1.17.0-stable/linux-amd64/go1.25"));
        assertTrue(!script.isAnvil("anvil"));
        assertTrue(!script.isAnvil(""));
    }

    /// @dev One foreign transaction before the 1st, 2nd, 3rd or 4th creation. No registry, and nobody loses money.
    function test_shiftedNonceLeavesNoRegistryAndNoLoss() public {
        for (uint256 strayBefore = 0; strayBefore < 4; ++strayBefore) {
            uint256 snapshot = vmx.snapshotState();
            Broken memory b = _deployWithStray(strayBefore);
            _checkNobodyLosesMoney(b);
            assertTrue(vmx.revertToState(snapshot));
        }
    }

    function _deployWithStray(uint256 strayBefore) private returns (Broken memory b) {
        uint256 nonce = vmx.getNonce(deployer);
        address coordinatorAt = vmx.computeCreateAddress(deployer, nonce + 1);
        address courtAt = vmx.computeCreateAddress(deployer, nonce + 2);
        address registryAt = vmx.computeCreateAddress(deployer, nonce + 3);
        vm.startPrank(deployer);
        if (strayBefore == 0) new Stray();
        b.pool = new ReviewerPool(IERC20(address(token)), address(wrapper), coordinatorAt, courtAt);
        if (strayBefore == 1) new Stray();
        b.coordinator = new ReviewCoordinator(b.pool, IProjectRegistry(registryAt), courtAt);
        if (strayBefore == 2) new Stray();
        b.court = new AppealCourt(b.pool, b.coordinator);
        if (strayBefore == 3) new Stray();
        try new ProjectRegistry(IERC20(address(token)), address(wrapper), b.pool, b.coordinator, b.court) {
            revert("a registry exists although the nonce was shifted");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(IProjectRegistry.BadBinding.selector));
        }
        vm.stopPrank();
    }

    /// @dev A wallet may already have staked in the orphaned Pool. It must get everything back, and nobody can be
    /// charged for a project.
    function _checkNobodyLosesMoney(Broken memory b) private {
        address early = address(0xEA51);
        token.transfer(early, 240 * UNIT);
        vm.startPrank(early);
        token.approve(address(b.pool), type(uint256).max);
        uint256 seat = b.pool.stake();
        vm.expectRevert(IReviewCoordinator.Unauthorized.selector);
        b.coordinator.openBudget(bytes32(uint256(1)), early, 1);
        b.pool.requestExit(seat);
        _skip(7 days + 1);
        b.pool.withdrawSeat(seat);
        vm.stopPrank();
        assertEq(token.balanceOf(early), 240 * UNIT);
        assertEq(token.balanceOf(address(b.pool)), 0);
    }
}

contract Stray {}
