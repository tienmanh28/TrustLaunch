// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @notice ERC-5192 minimal soulbound interface (https://eips.ethereum.org/EIPS/eip-5192).
/// @dev The interface ID is 0xb45a3c0e (the selector of locked(uint256)).
interface IERC5192 {
    /// @notice Emitted when the locking status is changed to locked.
    event Locked(uint256 tokenId);

    /// @notice Emitted when the locking status is changed to unlocked.
    event Unlocked(uint256 tokenId);

    /// @notice Returns the locking status of a soulbound token; reverts for a token that does not exist.
    function locked(uint256 tokenId) external view returns (bool);
}
