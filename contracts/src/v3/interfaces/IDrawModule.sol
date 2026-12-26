// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice What ReviewerPool asks the module that requested a draw.
interface IDrawModule {
    /// @notice Whether `wallet` has an interest in the matter behind `tag` and so must not be drawn for it.
    /// @dev ReviewerPool calls this while it processes a queue shared by every project. An implementation must
    /// never revert for a tag it issued, and must only read state that cannot change while the draw is waiting:
    /// otherwise the caller of processDraws could choose who is drawn by choosing when to call.
    function isExcluded(uint256 tag, address wallet) external view returns (bool);
}
