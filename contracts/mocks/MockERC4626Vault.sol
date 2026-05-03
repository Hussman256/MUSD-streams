// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// Manual 1:1 ERC-4626-compatible vault for tests (avoids OZ mcopy/Cancun dependency)
contract MockERC4626Vault is ERC20 {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;

    constructor(address _asset) ERC20("sMUSD", "sMUSD") {
        asset = IERC20(_asset);
    }

    // ── ERC-4626 interface (1:1 exchange rate) ────────────────────────────────

    function deposit(uint256 assets, address receiver) external returns (uint256 shares) {
        shares = assets; // 1:1
        asset.safeTransferFrom(msg.sender, address(this), assets);
        _mint(receiver, shares);
    }

    function redeem(uint256 shares, address receiver, address) external returns (uint256 assets) {
        assets = shares; // 1:1
        _burn(msg.sender, shares);
        asset.safeTransfer(receiver, assets);
    }

    function withdraw(uint256 assets, address receiver, address owner_) external returns (uint256 shares) {
        shares = assets;
        _burn(owner_, shares);
        asset.safeTransfer(receiver, assets);
    }

    function previewWithdraw(uint256 assets) external pure returns (uint256 shares) {
        shares = assets;
    }

    function previewRedeem(uint256 shares) external pure returns (uint256 assets) {
        assets = shares;
    }

    function previewDeposit(uint256 assets) external pure returns (uint256 shares) {
        shares = assets;
    }

    function totalAssets() external view returns (uint256) {
        return asset.balanceOf(address(this));
    }
}
