// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "./interfaces/IERC20.sol";
import {ProjectRegistry} from "./ProjectRegistry.sol";
import {ReviewCoordinator} from "./ReviewCoordinator.sol";
import {ReviewerStaking} from "./ReviewerStaking.sol";

/// @notice One-shot deployment of ProjectRegistry and ReviewCoordinator in a single transaction (finding R2-1).
/// @dev A project created before the Coordinator has code permanently skips the enrollment check. Creating both
/// contracts in one constructor leaves no block, and no transaction, in which such a project can appear.
/// This contract has no owner, no state-changing function, no payable entry point and no role in the protocol:
/// after construction it is only a record of three addresses. It holds no funds and nothing trusts its address.
contract V2CoreDeployment {
    ProjectRegistry public immutable registry;
    ReviewCoordinator public immutable coordinator;
    /// @notice Created by the Coordinator's own constructor; repeated here for convenience.
    ReviewerStaking public immutable staking;

    error InvalidCore();

    event V2CoreDeployed(
        address indexed registry, address indexed coordinator, address indexed staking, address fundingToken
    );

    constructor(IERC20 fundingToken) {
        ProjectRegistry registry_ = new ProjectRegistry(fundingToken);
        ReviewCoordinator coordinator_ = new ReviewCoordinator(registry_);
        ReviewerStaking staking_ = coordinator_.staking();
        if (
            registry_.projectCount() != 0 || address(registry_.fundingToken()) != address(fundingToken)
                || address(coordinator_.registry()) != address(registry_)
                || address(coordinator_.token()) != address(fundingToken)
                || staking_.coordinator() != address(coordinator_) || address(staking_.token()) != address(fundingToken)
        ) revert InvalidCore();
        registry = registry_;
        coordinator = coordinator_;
        staking = staking_;
        emit V2CoreDeployed(address(registry_), address(coordinator_), address(staking_), address(fundingToken));
    }
}
