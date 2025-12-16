// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

interface IIndexPriceOracle {
    function latestAnswer() external view returns (int256);

    function latestTimestamp() external view returns (uint256);
}
