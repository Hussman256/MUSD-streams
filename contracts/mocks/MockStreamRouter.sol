// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// Minimal mock router for BatchPayroll tests
contract MockStreamRouter {
    using SafeERC20 for IERC20;

    IERC20 public immutable musd;
    uint256 public nextStreamId;

    constructor(address _musd) {
        musd = IERC20(_musd);
    }

    function createStream(
        address,
        uint256,
        uint256,
        uint256 totalDeposit,
        uint256
    ) external returns (uint256 streamId) {
        musd.safeTransferFrom(msg.sender, address(this), totalDeposit);
        streamId = nextStreamId++;
    }
}
