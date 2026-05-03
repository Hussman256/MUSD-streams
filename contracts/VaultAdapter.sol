// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/interfaces/IERC4626.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract VaultAdapter is Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable musd;
    IERC4626 public immutable vault;

    address public streamRouter;

    event StreamRouterSet(address indexed router);

    modifier onlyRouter() {
        require(msg.sender == streamRouter, "VaultAdapter: not router");
        _;
    }

    constructor(address _musd, address _vault, address _owner) Ownable(_owner) {
        require(_musd != address(0), "VaultAdapter: zero musd");
        require(_vault != address(0), "VaultAdapter: zero vault");
        musd = IERC20(_musd);
        vault = IERC4626(_vault);
    }

    function setStreamRouter(address _router) external onlyOwner {
        require(_router != address(0), "VaultAdapter: zero router");
        streamRouter = _router;
        emit StreamRouterSet(_router);
    }

    /// Deposit musdAmount from caller (StreamRouter), return sMUSD shares
    function deposit(uint256 musdAmount) external onlyRouter returns (uint256 shares) {
        musd.safeTransferFrom(msg.sender, address(this), musdAmount);
        musd.forceApprove(address(vault), musdAmount);
        shares = vault.deposit(musdAmount, address(this));
    }

    /// Redeem enough shares to cover musdAmount, send MUSD to recipient
    function redeemForAmount(uint256 musdAmount, address recipient) external onlyRouter returns (uint256 received) {
        uint256 shares = vault.previewWithdraw(musdAmount);
        received = vault.redeem(shares, recipient, address(this));
    }

    /// Redeem all shares for a stream on cancel, send MUSD to recipient
    function redeemAll(uint256 shares, address recipient) external onlyRouter returns (uint256 musdAmount) {
        musdAmount = vault.redeem(shares, recipient, address(this));
    }

    /// Preview shares needed to withdraw musdAmount
    function previewWithdraw(uint256 musdAmount) external view returns (uint256 shares) {
        shares = vault.previewWithdraw(musdAmount);
    }

    /// Preview MUSD received from redeeming shares
    function previewRedeem(uint256 shares) external view returns (uint256 musdAmount) {
        musdAmount = vault.previewRedeem(shares);
    }
}
