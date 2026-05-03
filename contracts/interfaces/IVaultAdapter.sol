// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IVaultAdapter {
    function deposit(uint256 musdAmount) external returns (uint256 shares);
    function redeemForAmount(uint256 musdAmount, address recipient) external returns (uint256 received);
    function redeemAll(uint256 shares, address recipient) external returns (uint256 musdAmount);
    function previewWithdraw(uint256 musdAmount) external view returns (uint256 shares);
    function previewRedeem(uint256 shares) external view returns (uint256 musdAmount);
    function setStreamRouter(address _router) external;
}
