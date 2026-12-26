// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ProjectRegistry} from "../../../src/v3/ProjectRegistry.sol";
import {IAppealCourt} from "../../../src/v3/interfaces/IAppealCourt.sol";
import {IProjectRegistry} from "../../../src/v3/interfaces/IProjectRegistry.sol";
import {IReviewCoordinator} from "../../../src/v3/interfaces/IReviewCoordinator.sol";
import {IReviewerPool} from "../../../src/v3/interfaces/IReviewerPool.sol";
import {V3Base, VmExtra} from "../base/V3Base.sol";

/// @notice Answers getters from a table. A getter that was not set reverts, so the tests also show that the
/// Registry asks for nothing outside the list of spec 8.2 and section 4.
contract FakeGetters {
    mapping(bytes4 getter => bytes32) private _values;
    mapping(bytes4 getter => bool) private _known;

    error UnknownGetter(bytes4 getter);

    function set(bytes4 getter, bytes32 value) public {
        _values[getter] = value;
        _known[getter] = true;
    }

    function set(bytes4 getter, address value) external {
        set(getter, bytes32(uint256(uint160(value))));
    }

    fallback() external {
        if (!_known[msg.sig]) revert UnknownGetter(msg.sig);
        bytes32 value = _values[msg.sig];
        assembly {
            mstore(0, value)
            return(0, 32)
        }
    }
}

/// @notice Creates one registry. Calls of the test contract may raise its nonce when forge runs each as its own
/// transaction, so the address is computed here, in the same call as the creation.
contract RegistryMaker {
    /// @param shift 0 when the Coordinator names the address that is about to be used.
    function make(
        IERC20 token,
        address vrf,
        IReviewerPool pool,
        FakeGetters coordinator,
        IAppealCourt court,
        VmExtra vmx,
        int256 shift
    ) external returns (ProjectRegistry) {
        uint256 nonce = uint256(int256(uint256(vmx.getNonce(address(this)))) + shift);
        coordinator.set(IReviewCoordinator.REGISTRY.selector, vmx.computeCreateAddress(address(this), nonce));
        return new ProjectRegistry(token, vrf, pool, IReviewCoordinator(address(coordinator)), court);
    }
}

contract RegistryBindingTest is V3Base {
    bytes4 private constant WRAPPER_GETTER = bytes4(keccak256("i_vrfV2PlusWrapper()"));
    address private constant TOKEN = address(0x7011);
    address private constant WRAPPER = address(0x3211);
    address private constant OTHER = address(0x0DD);

    RegistryMaker private maker;
    FakeGetters private fakePool;
    FakeGetters private fakeCoordinator;
    FakeGetters private fakeCourt;

    function setUp() public {
        maker = new RegistryMaker();
        fakePool = new FakeGetters();
        fakeCoordinator = new FakeGetters();
        fakeCourt = new FakeGetters();
        fakePool.set(IReviewerPool.TOKEN.selector, TOKEN);
        fakePool.set(WRAPPER_GETTER, WRAPPER);
        fakePool.set(IReviewerPool.COORDINATOR.selector, address(fakeCoordinator));
        fakePool.set(IReviewerPool.COURT.selector, address(fakeCourt));
        fakePool.set(IReviewerPool.SEAT.selector, bytes32(uint256(200e6)));
        fakePool.set(IReviewerPool.RESERVE.selector, bytes32(uint256(40e6)));
        fakeCoordinator.set(IReviewCoordinator.POOL.selector, address(fakePool));
        fakeCoordinator.set(IReviewCoordinator.COURT.selector, address(fakeCourt));
        fakeCoordinator.set(IReviewCoordinator.SEAT.selector, bytes32(uint256(200e6)));
        fakeCourt.set(IAppealCourt.POOL.selector, address(fakePool));
        fakeCourt.set(IAppealCourt.COORDINATOR.selector, address(fakeCoordinator));
        fakeCourt.set(IAppealCourt.REVIEWER_SEAT.selector, bytes32(uint256(200e6)));
        fakeCourt.set(IAppealCourt.SILENT_SLASH.selector, bytes32(uint256(40e6)));
    }

    function _make(address asset, address vrf, int256 shift) private returns (ProjectRegistry) {
        return maker.make(
            IERC20(asset),
            vrf,
            IReviewerPool(address(fakePool)),
            fakeCoordinator,
            IAppealCourt(address(fakeCourt)),
            vmx,
            shift
        );
    }

    /// @dev Many creations fail in one test, so this uses try/catch: expectRevert would end the test at the first.
    function _assertRefused(address asset, address vrf, int256 shift) private {
        try maker.make(
            IERC20(asset),
            vrf,
            IReviewerPool(address(fakePool)),
            fakeCoordinator,
            IAppealCourt(address(fakeCourt)),
            vmx,
            shift
        ) returns (
            ProjectRegistry
        ) {
            revert("registry was created");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(IProjectRegistry.BadBinding.selector));
        }
    }

    function _assertRefused() private {
        _assertRefused(TOKEN, WRAPPER, 0);
    }

    /// @dev Everything as it should be, which also proves that a refusal in another test has one cause only.
    function _assertAccepted() private {
        ProjectRegistry made = _make(TOKEN, WRAPPER, 0);
        assertEq(address(made.COORDINATOR()), address(fakeCoordinator));
        assertEq(address(made.TOKEN()), TOKEN);
    }

    function _wrongAddress(FakeGetters fake, bytes4 getter, address right) private {
        fake.set(getter, OTHER);
        _assertRefused();
        fake.set(getter, address(0));
        _assertRefused();
        fake.set(getter, right);
        _assertAccepted();
    }

    function _wrongNumber(FakeGetters fake, bytes4 getter, uint256 right) private {
        fake.set(getter, bytes32(right - 1));
        _assertRefused();
        fake.set(getter, bytes32(right + 1));
        _assertRefused();
        fake.set(getter, bytes32(right));
        _assertAccepted();
    }

    function test_rightSet() public {
        _assertAccepted();
    }

    function test_poolToken() public {
        _wrongAddress(fakePool, IReviewerPool.TOKEN.selector, TOKEN);
    }

    function test_poolWrapper() public {
        _wrongAddress(fakePool, WRAPPER_GETTER, WRAPPER);
    }

    function test_tokenArgument() public {
        _assertRefused(OTHER, WRAPPER, 0);
    }

    function test_wrapperArgument() public {
        _assertRefused(TOKEN, OTHER, 0);
    }

    function test_poolCoordinator() public {
        _wrongAddress(fakePool, IReviewerPool.COORDINATOR.selector, address(fakeCoordinator));
    }

    function test_poolCourt() public {
        _wrongAddress(fakePool, IReviewerPool.COURT.selector, address(fakeCourt));
    }

    function test_coordinatorPool() public {
        _wrongAddress(fakeCoordinator, IReviewCoordinator.POOL.selector, address(fakePool));
    }

    function test_coordinatorCourt() public {
        _wrongAddress(fakeCoordinator, IReviewCoordinator.COURT.selector, address(fakeCourt));
    }

    function test_coordinatorRegistry() public {
        // The Coordinator names the address before or after the one that is really used.
        _assertRefused(TOKEN, WRAPPER, -1);
        _assertRefused(TOKEN, WRAPPER, 1);
        _assertAccepted();
    }

    function test_courtPool() public {
        _wrongAddress(fakeCourt, IAppealCourt.POOL.selector, address(fakePool));
    }

    function test_courtCoordinator() public {
        _wrongAddress(fakeCourt, IAppealCourt.COORDINATOR.selector, address(fakeCoordinator));
    }

    function test_coordinatorSeat() public {
        _wrongNumber(fakeCoordinator, IReviewCoordinator.SEAT.selector, 200e6);
    }

    function test_courtSeat() public {
        _wrongNumber(fakeCourt, IAppealCourt.REVIEWER_SEAT.selector, 200e6);
    }

    function test_poolSeat() public {
        _wrongNumber(fakePool, IReviewerPool.SEAT.selector, 200e6);
    }

    /// @dev At most the reserve: equal and lower are fine, one unit more is not.
    function test_courtSilentSlash() public {
        fakeCourt.set(IAppealCourt.SILENT_SLASH.selector, bytes32(uint256(40e6 + 1)));
        _assertRefused();
        fakeCourt.set(IAppealCourt.SILENT_SLASH.selector, bytes32(uint256(40e6 - 1)));
        _assertAccepted();
        fakeCourt.set(IAppealCourt.SILENT_SLASH.selector, bytes32(uint256(40e6)));
        fakePool.set(IReviewerPool.RESERVE.selector, bytes32(uint256(40e6 - 1)));
        _assertRefused();
    }

    // ---------------------------------------------------------------- the real contracts

    function test_realSet() public {
        _deploy();
        assertEq(address(coordinator.REGISTRY()), address(registry));
        assertEq(address(registry.COORDINATOR()), address(coordinator));
        assertEq(address(registry.TOKEN()), address(token));
        assertEq(address(coordinator.POOL()), address(pool));
        assertEq(coordinator.COURT(), address(court));
        assertEq(address(court.POOL()), address(pool));
        assertEq(address(court.COORDINATOR()), address(coordinator));
    }

    /// @dev A registry made one transaction later than planned is not the one that the Coordinator names (spec 8.2).
    function test_realSet_registryOutOfTurn() public {
        _deploy();
        try this.createRealForTest() {
            revert("registry was created");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(IProjectRegistry.BadBinding.selector));
        }
    }

    function createRealForTest() external {
        new ProjectRegistry(IERC20(address(token)), address(wrapper), pool, coordinator, court);
    }
}
