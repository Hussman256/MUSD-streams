// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IMEZOTier {
    function hasDiscount(address account) external view returns (bool);
    function discountThreshold() external view returns (uint256);
    function setDiscountThreshold(uint256 _threshold) external;
    function setVeMEZO(address _veMEZO) external;
}
