// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {SandboxGovernanceConfig} from "../src/SandboxGovernanceConfig.sol";

/// @dev Stock-Timelock semantics rehearsal only, separate from the restricted Governor acceptance package.
contract TimelockSemanticsActor {
    address public immutable operator = msg.sender;
    TimelockController public controller;

    function bind(TimelockController t) external {
        require(msg.sender == operator && address(controller) == address(0), "fixture bind");
        controller = t;
    }

    function schedule(address target, bytes memory data, bytes32 salt) external {
        require(msg.sender == operator, "fixture operator");
        controller.schedule(target, 0, data, 0, salt, controller.getMinDelay());
    }

    function cancel(bytes32 id) external {
        require(msg.sender == operator, "fixture operator");
        controller.cancel(id);
    }

    function execute(address target, bytes memory data, bytes32 salt) external {
        require(msg.sender == operator, "fixture operator");
        controller.execute(target, 0, data, 0, salt);
    }
}

contract TimelockCancellationSemanticsTest is TestBase {
    function testStockCancellationAllowsReschedulingSameOperationWithFreshDelay() public {
        TimelockSemanticsActor actor = new TimelockSemanticsActor();
        address[] memory actors = new address[](1);
        actors[0] = address(actor);
        TimelockController t = new TimelockController(3600, actors, actors, address(0));
        actor.bind(t);
        SandboxGovernanceConfig c = new SandboxGovernanceConfig(address(t));
        bytes memory data = abi.encodeCall(c.setDisplayPageSize, (30));
        bytes32 salt = keccak256("stock semantics only");
        bytes32 id = t.hashOperation(address(c), 0, data, 0, salt);
        actor.schedule(address(c), data, salt);
        uint256 firstEta = t.getTimestamp(id);
        vm.warp(firstEta - 1);
        actor.cancel(id);
        assertTrue(!t.isOperation(id));
        actor.schedule(address(c), data, salt);
        uint256 secondEta = t.getTimestamp(id);
        assertEq(secondEta, block.timestamp + 3600);
        assertTrue(secondEta > firstEta);
        vm.warp(firstEta);
        vm.expectRevert(
            abi.encodeWithSelector(
                TimelockController.TimelockUnexpectedOperationState.selector, id, bytes32(uint256(4))
            )
        );
        actor.execute(address(c), data, salt);
        vm.warp(secondEta);
        actor.execute(address(c), data, salt);
        assertEq(c.displayPageSize(), 30);
        assertTrue(t.isOperationDone(id));
        vm.expectRevert(
            abi.encodeWithSelector(
                TimelockController.TimelockUnexpectedOperationState.selector, id, bytes32(uint256(1))
            )
        );
        actor.schedule(address(c), data, salt);
    }
}
