// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IVeMEZO {
    function balanceOf(address account) external view returns (uint256);
}

contract MEZOTier is Ownable {
    IVeMEZO public veMEZO;
    uint256 public discountThreshold = 1000e18;

    event ThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);
    event VeMEZOUpdated(address oldVeMEZO, address newVeMEZO);

    constructor(address _veMEZO, address _owner) Ownable(_owner) {
        veMEZO = IVeMEZO(_veMEZO);
    }

    function hasDiscount(address account) external view returns (bool) {
        if (address(veMEZO) == address(0)) return false;
        return veMEZO.balanceOf(account) >= discountThreshold;
    }

    function setDiscountThreshold(uint256 _threshold) external onlyOwner {
        emit ThresholdUpdated(discountThreshold, _threshold);
        discountThreshold = _threshold;
    }

    function setVeMEZO(address _veMEZO) external onlyOwner {
        emit VeMEZOUpdated(address(veMEZO), _veMEZO);
        veMEZO = IVeMEZO(_veMEZO);
    }
}
