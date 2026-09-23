// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IERC20} from "../interfaces/IERC20.sol";

library SafeTransferLib {
    error TokenCallFailed();
    error TokenBalanceQueryFailed();

    function safeTransfer(IERC20 token, address to, uint256 amount) internal {
        (bool success, bytes memory data) = address(token).call(abi.encodeCall(IERC20.transfer, (to, amount)));
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) revert TokenCallFailed();
    }

    function safeTransferFrom(IERC20 token, address from, address to, uint256 amount) internal {
        (bool success, bytes memory data) = address(token).call(abi.encodeCall(IERC20.transferFrom, (from, to, amount)));
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) revert TokenCallFailed();
    }

    function safeBalanceOf(IERC20 token, address account) internal view returns (uint256 balance) {
        (bool success, bytes memory data) = address(token).staticcall(abi.encodeCall(IERC20.balanceOf, (account)));
        if (!success || data.length < 32) revert TokenBalanceQueryFailed();
        balance = abi.decode(data, (uint256));
    }
}
