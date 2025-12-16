// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title IndexPriceOracle
 * @notice Minimal owner-controlled price oracle for hackathon demos.
 *         Stores a single ETH/USD price with 8 decimals and emits updates for UI consumption.
 */
contract IndexPriceOracle is Ownable {
    /// @notice Oracle answers conform to Chainlink's 8 decimal format.
    uint8 public constant DECIMALS = 8;

    /// @notice Latest price answer (e.g., 3_500 * 1e8).
    int256 private _price;

    /// @notice Timestamp (seconds) for the last update.
    uint64 public lastUpdated;

    event PriceUpdated(int256 price, uint64 timestamp);

    constructor(int256 initialPrice, address owner_) Ownable(owner_) {
        require(initialPrice > 0, "Price required");
        _setPrice(initialPrice);
    }

    /// @notice Returns the latest price answer.
    function latestAnswer() external view returns (int256) {
        return _price;
    }

    /// @notice Returns the timestamp of the latest price update.
    function latestTimestamp() external view returns (uint64) {
        return lastUpdated;
    }

    /// @notice Owner-only setter to push a new price.
    function setPrice(int256 newPrice) external onlyOwner {
        require(newPrice > 0, "Invalid price");
        _setPrice(newPrice);
    }

    function _setPrice(int256 newPrice) internal {
        _price = newPrice;
        lastUpdated = uint64(block.timestamp);
        emit PriceUpdated(newPrice, lastUpdated);
    }
}
