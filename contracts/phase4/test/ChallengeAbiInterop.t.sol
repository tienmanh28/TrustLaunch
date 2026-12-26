// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ChallengeCoordinatorTest} from "./ChallengeCoordinator.t.sol";

contract ChallengeAbiInteropTest is ChallengeCoordinatorTest {
    function testABIExportsRealEVMReviewReturnAndRuntime() public {
        bytes32 id = _provisional(true);
        string memory raw = string.concat('{"sourceKind":"foundry-local-abi-return","networkClaim":"none",',
            '"coordinator":"',evm.toString(address(c)),'","factory":"',evm.toString(address(c.factory())),
            '","token":"',evm.toString(address(token)),'","policyHash":"',evm.toString(abi.encodePacked(c.policyHash())),
            '","reviewId":"',evm.toString(abi.encodePacked(id)),'","runtime":"',evm.toString(address(c).code),
            '","reviewReturn":"',evm.toString(abi.encode(c.review(id))),'"}');
        evm.writeFile("evidence/abi-review-current.json",raw);
        assertEq(e.creatorCredit(),0);
    }
}
