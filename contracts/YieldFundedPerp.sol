// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

import {ILiquidUSDLike} from "./interfaces/ILiquidUSDLike.sol";
import {IIndexPriceOracle} from "./interfaces/IIndexPriceOracle.sol";

contract YieldFundedPerp is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for ILiquidUSDLike;

    uint256 private constant BPS_DIVISOR = 10_000;
    uint256 private constant ONE = 1e18;
    uint256 private constant PRICE_SCALE = 1e10; // convert 1e8 oracle answer to 1e18
    uint256 private constant SECONDS_PER_HOUR = 3600;
    uint256 private constant YEAR_IN_SECONDS = 365 days;

    ILiquidUSDLike public immutable marginToken;
    IIndexPriceOracle public oracle;

    struct Position {
        bool isLong;
        uint256 sizeUsd;
        uint256 entryPrice;
        uint256 marginUsd;
        int256 fundingEntryIndex;
        int256 fundingAccruedUsd;
    }

    mapping(address => Position) public positions;

    uint256 public intervalSeconds;
    uint256 public aprBps;
    uint256 public kSensitivityBps;
    uint256 public fundingRateMaxBpsPerHour;
    uint256 public maxLeverageBps;
    uint256 public maintenanceMarginBps;
    uint256 public maxOpenInterestUsd;
    uint256 public maxImbalanceUsd;
    uint256 public liquidationFeeBps;
    uint256 public oracleStaleThreshold;

    address public feeRecipient;

    uint256 public oiLongUsd;
    uint256 public oiShortUsd;
    uint256 public aumUsd;
    uint256 public yieldReserveUsd;
    uint256 public protocolFeesUsd;

    uint256 public lastSettleTs;
    uint256 public lastFundingNeedUsd;
    uint256 public lastYieldGeneratedUsd;
    uint256 public lastYieldUsedUsd;
    uint256 public lastCoveragePct1e18;
    uint256 public lastFrPerHourBps;
    uint256 public lastFrPerIntervalBps;
    uint256 public lastElapsedSeconds;

    int256 public cumFundingLongIndex;
    int256 public cumFundingShortIndex;

    struct PositionView {
        bool isLong;
        uint256 sizeUsd;
        uint256 entryPrice;
        uint256 marginUsd;
        int256 fundingAccruedUsd;
        int256 pendingFundingUsd;
        int256 unrealizedPnlUsd;
        int256 equityUsd;
        uint256 leverageX1e4;
    }

    event Deposited(address indexed account, uint256 amountUsd);
    event Withdrawn(address indexed account, uint256 amountUsd);
    event PositionIncreased(
        address indexed account,
        bool isLong,
        uint256 deltaSizeUsd,
        uint256 newSizeUsd,
        uint256 price
    );
    event PositionClosed(
        address indexed account,
        bool wasLong,
        uint256 deltaSizeUsd,
        uint256 remainingSizeUsd,
        uint256 closePrice,
        int256 realizedPnlUsd
    );
    event PositionFlipped(
        address indexed account,
        bool newIsLong,
        uint256 newSizeUsd,
        uint256 entryPrice
    );
    event FundingSettled(
        uint256 oiLongUsd,
        uint256 oiShortUsd,
        uint256 deltaOiUsd,
        uint256 frPerHourBps,
        uint256 elapsedSeconds,
        uint256 fundingNeedUsd,
        uint256 yieldGeneratedUsd,
        uint256 yieldUsedUsd,
        uint256 coveragePct1e18,
        int256 cumFundingLongIndex,
        int256 cumFundingShortIndex,
        uint256 yieldReserveUsd
    );
    event Liquidated(address indexed account, uint256 sizeUsd, uint256 price, uint256 penaltyUsd);
    event ParamsUpdated(bytes32 indexed name, uint256 oldValue, uint256 newValue);
    event OracleUpdated(address indexed newOracle);
    event FeeRecipientUpdated(address indexed newRecipient);
    event ProtocolFeesWithdrawn(address indexed to, uint256 amount);

    error IntervalNotElapsed();
    error InvalidAmount();
    error InvalidPrice();
    error OracleStale();
    error InsufficientMargin();
    error InsufficientEquity();
    error MaxOpenInterest();
    error MaxImbalance();
    error LeverageTooHigh();
    error PositionHealthy();
    error MintFailed();
    error InvalidOracle();

    constructor(
        address marginToken_,
        address oracle_,
        address owner_,
        address feeRecipient_,
        uint256 intervalSeconds_,
        uint256 aprBps_,
        uint256 kSensitivityBps_,
        uint256 fundingRateMaxBpsPerHour_,
        uint256 maxLeverageBps_,
        uint256 maintenanceMarginBps_,
        uint256 maxOpenInterestUsd_,
        uint256 maxImbalanceUsd_,
        uint256 liquidationFeeBps_,
        uint256 oracleStaleThreshold_
    ) Ownable(owner_) {
        require(marginToken_ != address(0) && oracle_ != address(0) && feeRecipient_ != address(0), "Zero address");
        marginToken = ILiquidUSDLike(marginToken_);
        oracle = IIndexPriceOracle(oracle_);
        feeRecipient = feeRecipient_;

        intervalSeconds = intervalSeconds_;
        aprBps = aprBps_;
        kSensitivityBps = kSensitivityBps_;
        fundingRateMaxBpsPerHour = fundingRateMaxBpsPerHour_;
        maxLeverageBps = maxLeverageBps_;
        maintenanceMarginBps = maintenanceMarginBps_;
        maxOpenInterestUsd = maxOpenInterestUsd_;
        maxImbalanceUsd = maxImbalanceUsd_;
        liquidationFeeBps = liquidationFeeBps_;
        oracleStaleThreshold = oracleStaleThreshold_;

        lastSettleTs = block.timestamp;
    }

    // ----- External user actions -----

    function deposit(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert InvalidAmount();
        Position storage pos = positions[msg.sender];
        marginToken.safeTransferFrom(msg.sender, address(this), amount);
        pos.marginUsd += amount;
        aumUsd += amount;
        emit Deposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        Position storage pos = positions[msg.sender];
        _settleIfNeeded();
        _realizeFunding(pos);

        if (amount > pos.marginUsd) revert InsufficientMargin();

        uint256 price = _getIndexPrice();
        int256 equityBefore = _equityInt(pos, price);
        if (equityBefore <= 0 || uint256(equityBefore) < amount) revert InsufficientEquity();

        uint256 maintenanceRequirement = _maintenanceRequirement(pos.sizeUsd);
        int256 equityAfter = equityBefore - int256(amount);
        if (equityAfter < int256(maintenanceRequirement)) revert InsufficientEquity();

        pos.marginUsd -= amount;
        aumUsd -= amount;
        marginToken.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    function openPosition(bool isLong, uint256 sizeUsd) external nonReentrant whenNotPaused {
        if (sizeUsd == 0) revert InvalidAmount();
        Position storage pos = positions[msg.sender];
        _settleIfNeeded();
        _realizeFunding(pos);

        uint256 price = _getIndexPrice();
        uint256 remaining = sizeUsd;
        bool flipped = false;

        if (pos.sizeUsd > 0 && pos.isLong != isLong) {
            uint256 reduce = remaining > pos.sizeUsd ? pos.sizeUsd : remaining;
            if (reduce > 0) {
                _closePortion(msg.sender, pos, reduce, price);
                remaining -= reduce;
            }
            if (pos.sizeUsd == 0 && remaining > 0) {
                pos.isLong = isLong;
                pos.entryPrice = price;
                pos.sizeUsd = remaining;
                pos.fundingEntryIndex = _currentFundingIndex(isLong);
                _increaseOi(isLong, remaining);
                flipped = true;
                emit PositionFlipped(msg.sender, isLong, pos.sizeUsd, price);
                remaining = 0;
            }
        }

        if (remaining > 0) {
            if (pos.sizeUsd == 0) {
                pos.isLong = isLong;
                pos.entryPrice = price;
                pos.sizeUsd = remaining;
                pos.fundingEntryIndex = _currentFundingIndex(isLong);
            } else {
                pos.entryPrice = _weightedPrice(pos.entryPrice, pos.sizeUsd, price, remaining);
                pos.sizeUsd += remaining;
                pos.fundingEntryIndex = _currentFundingIndex(isLong);
            }
            _increaseOi(isLong, remaining);
            emit PositionIncreased(msg.sender, isLong, remaining, pos.sizeUsd, price);
        }

        _enforceRisk(pos, price);

        if (flipped) {
            // already emitted PositionFlipped
        }
    }

    function closePosition(uint256 sizeUsd) external nonReentrant whenNotPaused {
        if (sizeUsd == 0) revert InvalidAmount();
        Position storage pos = positions[msg.sender];
        if (pos.sizeUsd == 0) revert InsufficientMargin();

        _settleIfNeeded();
        _realizeFunding(pos);

        uint256 price = _getIndexPrice();
        uint256 amountToClose = sizeUsd > pos.sizeUsd ? pos.sizeUsd : sizeUsd;

        _closePortion(msg.sender, pos, amountToClose, price);
        if (pos.sizeUsd > 0) {
            pos.fundingEntryIndex = _currentFundingIndex(pos.isLong);
            _enforceRisk(pos, price);
        }
    }

    // ----- Settlement -----

    function settleFunding() public nonReentrant returns (uint256 fundingNeedUsd, uint256 yieldUsedUsd) {
        if (block.timestamp < lastSettleTs + intervalSeconds) revert IntervalNotElapsed();
        uint256 elapsed = block.timestamp - lastSettleTs;
        (fundingNeedUsd, yieldUsedUsd) = _settleFunding(elapsed);
    }

    // ----- Liquidations -----

    function liquidate(address account) external nonReentrant {
        Position storage pos = positions[account];
        if (pos.sizeUsd == 0) revert InsufficientMargin();

        _settleIfNeeded();
        _realizeFunding(pos);

        uint256 price = _getIndexPrice();
        int256 equity = _equityInt(pos, price);
        uint256 maintenanceRequirement = _maintenanceRequirement(pos.sizeUsd);
        if (equity >= int256(maintenanceRequirement)) revert PositionHealthy();

        uint256 size = pos.sizeUsd;
        _closePortion(account, pos, size, price);
        int256 equityAfterClose = _equityInt(pos, price);
        uint256 penalty = Math.mulDiv(uint256(_maxZero(equityAfterClose)), liquidationFeeBps, BPS_DIVISOR);
        if (penalty > pos.marginUsd) {
            penalty = pos.marginUsd;
        }
        if (penalty > 0) {
            pos.marginUsd -= penalty;
            protocolFeesUsd += penalty;
            aumUsd -= penalty;
        }

        emit Liquidated(account, size, price, penalty);
    }

    // ----- Owner controls -----

    function pause() external onlyOwner {
        _pause();
    }

    function _settleFunding(uint256 elapsed)
        internal
        returns (uint256 fundingNeedUsd, uint256 yieldUsedUsd)
    {
        lastSettleTs = block.timestamp;
        lastElapsedSeconds = elapsed;

        uint256 yieldGenerated = _accrueYield(elapsed);
        uint256 frHourBps = 0;
        uint256 frIntervalBps = 0;
        uint256 coveragePct = 0;
        uint256 deltaOi = 0;
        uint256 creditPerUsd = 0;
        uint256 debitPerUsd = 0;
        uint256 heavyOi = 0;
        uint256 lightOi = 0;
        uint256 fundingRemainder = 0;

        if (oiLongUsd != 0 && oiShortUsd != 0) {
            deltaOi = oiLongUsd > oiShortUsd ? oiLongUsd - oiShortUsd : oiShortUsd - oiLongUsd;
            uint256 totalOi = oiLongUsd + oiShortUsd;
            if (deltaOi > 0) {
                frHourBps = Math.min(
                    fundingRateMaxBpsPerHour,
                    Math.mulDiv(kSensitivityBps, deltaOi, totalOi + 1)
                );
                frIntervalBps = Math.mulDiv(frHourBps, elapsed, SECONDS_PER_HOUR);
                uint256 frIntervalRateWad = frIntervalBps * (1e14);
                fundingNeedUsd = Math.mulDiv(deltaOi, frIntervalRateWad, ONE);
            }

            if (fundingNeedUsd > 0) {
                uint256 availableYield = yieldReserveUsd;
                if (availableYield >= fundingNeedUsd) {
                    yieldUsedUsd = fundingNeedUsd;
                    fundingRemainder = 0;
                    coveragePct = ONE;
                } else {
                    yieldUsedUsd = availableYield;
                    coveragePct = fundingNeedUsd == 0 ? 0 : Math.mulDiv(yieldUsedUsd, ONE, fundingNeedUsd);
                    fundingRemainder = fundingNeedUsd - yieldUsedUsd;
                }
                yieldReserveUsd -= yieldUsedUsd;

                bool longsAreLight = oiLongUsd <= oiShortUsd;
                lightOi = longsAreLight ? oiLongUsd : oiShortUsd;
                heavyOi = longsAreLight ? oiShortUsd : oiLongUsd;

                if (lightOi > 0) {
                    creditPerUsd = Math.mulDiv(fundingNeedUsd, ONE, lightOi);
                    if (longsAreLight) {
                        cumFundingLongIndex += int256(creditPerUsd);
                    } else {
                        cumFundingShortIndex += int256(creditPerUsd);
                    }
                }

                if (fundingRemainder > 0 && heavyOi > 0) {
                    debitPerUsd = Math.mulDiv(fundingRemainder, ONE, heavyOi);
                    if (longsAreLight) {
                        cumFundingShortIndex -= int256(debitPerUsd);
                    } else {
                        cumFundingLongIndex -= int256(debitPerUsd);
                    }
                }
            }
        }

        lastFundingNeedUsd = fundingNeedUsd;
        lastYieldGeneratedUsd = yieldGenerated;
        lastYieldUsedUsd = yieldUsedUsd;
        lastCoveragePct1e18 = coveragePct;
        lastFrPerHourBps = frHourBps;
        lastFrPerIntervalBps = frIntervalBps;

        emit FundingSettled(
            oiLongUsd,
            oiShortUsd,
            deltaOi,
            frHourBps,
            elapsed,
            fundingNeedUsd,
            yieldGenerated,
            yieldUsedUsd,
            coveragePct,
            cumFundingLongIndex,
            cumFundingShortIndex,
            yieldReserveUsd
        );
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function setOracle(address newOracle) external onlyOwner {
        if (newOracle == address(0)) revert InvalidOracle();
        oracle = IIndexPriceOracle(newOracle);
        emit OracleUpdated(newOracle);
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert InvalidAmount();
        address old = feeRecipient;
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(newRecipient);
        emit ParamsUpdated("feeRecipient", uint256(uint160(old)), uint256(uint160(newRecipient)));
    }

    function setAprBps(uint256 newApr) external onlyOwner {
        emit ParamsUpdated("aprBps", aprBps, newApr);
        aprBps = newApr;
    }

    function setIntervalSeconds(uint256 newInterval) external onlyOwner {
        emit ParamsUpdated("intervalSeconds", intervalSeconds, newInterval);
        intervalSeconds = newInterval;
    }

    function setRiskParams(
        uint256 newK,
        uint256 newFrMax,
        uint256 newMaxLev,
        uint256 newMaintenance,
        uint256 newMaxOi,
        uint256 newMaxImbalance,
        uint256 newLiquidationFeeBps,
        uint256 newOracleStaleThreshold
    ) external onlyOwner {
        emit ParamsUpdated("kSensitivityBps", kSensitivityBps, newK);
        emit ParamsUpdated("fundingRateMaxBpsPerHour", fundingRateMaxBpsPerHour, newFrMax);
        emit ParamsUpdated("maxLeverageBps", maxLeverageBps, newMaxLev);
        emit ParamsUpdated("maintenanceMarginBps", maintenanceMarginBps, newMaintenance);
        emit ParamsUpdated("maxOpenInterestUsd", maxOpenInterestUsd, newMaxOi);
        emit ParamsUpdated("maxImbalanceUsd", maxImbalanceUsd, newMaxImbalance);
        emit ParamsUpdated("liquidationFeeBps", liquidationFeeBps, newLiquidationFeeBps);
        emit ParamsUpdated("oracleStaleThreshold", oracleStaleThreshold, newOracleStaleThreshold);
        kSensitivityBps = newK;
        fundingRateMaxBpsPerHour = newFrMax;
        maxLeverageBps = newMaxLev;
        maintenanceMarginBps = newMaintenance;
        maxOpenInterestUsd = newMaxOi;
        maxImbalanceUsd = newMaxImbalance;
        liquidationFeeBps = newLiquidationFeeBps;
        oracleStaleThreshold = newOracleStaleThreshold;
    }

    function withdrawProtocolFees(address to, uint256 amount) external onlyOwner {
        if (amount == 0 || amount > protocolFeesUsd) revert InvalidAmount();
        protocolFeesUsd -= amount;
        marginToken.safeTransfer(to, amount);
        emit ProtocolFeesWithdrawn(to, amount);
    }

    // ----- Views -----

    function getPositionView(address account) external view returns (PositionView memory viewData) {
        Position storage pos = positions[account];
        uint256 price = _getIndexPrice();
        int256 pendingFunding = _pendingFunding(pos);
        int256 unrealized = _unrealizedPnlInt(pos, price);
        int256 equity = _equityIntWithComponents(pos, pendingFunding, unrealized);
        uint256 leverage = pos.sizeUsd == 0 || equity <= 0
            ? 0
            : Math.mulDiv(pos.sizeUsd, BPS_DIVISOR, uint256(equity));
        viewData = PositionView({
            isLong: pos.isLong,
            sizeUsd: pos.sizeUsd,
            entryPrice: pos.entryPrice,
            marginUsd: pos.marginUsd,
            fundingAccruedUsd: pos.fundingAccruedUsd,
            pendingFundingUsd: pendingFunding,
            unrealizedPnlUsd: unrealized,
            equityUsd: equity,
            leverageX1e4: leverage
        });
    }

    // ----- Internal helpers -----

    function _settleIfNeeded() internal {
        if (block.timestamp >= lastSettleTs + intervalSeconds) {
            uint256 elapsed = block.timestamp - lastSettleTs;
            _settleFunding(elapsed);
        }
    }

    function _realizeFunding(Position storage pos) internal {
        if (pos.sizeUsd == 0) {
            pos.fundingEntryIndex = 0;
            return;
        }

        int256 currentIndex = _currentFundingIndex(pos.isLong);
        int256 delta = currentIndex - pos.fundingEntryIndex;
        if (delta != 0) {
            int256 pnl = (int256(pos.sizeUsd) * delta) / int256(ONE);
            if (pnl != 0) {
                pos.fundingAccruedUsd += pnl;
                _adjustMargin(pos, pnl);
            }
            pos.fundingEntryIndex = currentIndex;
        }
    }

    function _closePortion(
        address account,
        Position storage pos,
        uint256 sizeUsd,
        uint256 price
    ) internal {
        require(sizeUsd > 0 && sizeUsd <= pos.sizeUsd, "Invalid close");
        bool wasLong = pos.isLong;
        int256 pnl = _calcPnl(wasLong, sizeUsd, pos.entryPrice, price);
        _adjustMargin(pos, pnl);

        pos.sizeUsd -= sizeUsd;
        if (pos.isLong) {
            oiLongUsd -= sizeUsd;
        } else {
            oiShortUsd -= sizeUsd;
        }

        if (pos.sizeUsd == 0) {
            pos.entryPrice = 0;
            pos.fundingEntryIndex = 0;
        }

        emit PositionClosed(account, wasLong, sizeUsd, pos.sizeUsd, price, pnl);
    }

    function _adjustMargin(Position storage pos, int256 pnl) internal {
        if (pnl == 0) return;
        if (pnl > 0) {
            uint256 gain = uint256(pnl);
            pos.marginUsd += gain;
            aumUsd += gain;
        } else {
            uint256 loss = uint256(-pnl);
            if (loss > pos.marginUsd) revert InsufficientMargin();
            pos.marginUsd -= loss;
            if (loss > aumUsd) revert InsufficientMargin();
            aumUsd -= loss;
        }
    }

    function _increaseOi(bool isLong, uint256 delta) internal {
        if (delta == 0) return;
        uint256 newLong = oiLongUsd;
        uint256 newShort = oiShortUsd;
        if (isLong) {
            newLong += delta;
            if (newLong > maxOpenInterestUsd) revert MaxOpenInterest();
        } else {
            newShort += delta;
            if (newShort > maxOpenInterestUsd) revert MaxOpenInterest();
        }

        uint256 imbalance = newLong > newShort ? newLong - newShort : newShort - newLong;
        if (imbalance > maxImbalanceUsd) revert MaxImbalance();

        if (isLong) {
            oiLongUsd = newLong;
        } else {
            oiShortUsd = newShort;
        }
    }

    function _enforceRisk(Position storage pos, uint256 price) internal view {
        if (pos.sizeUsd == 0) return;
        int256 equity = _equityInt(pos, price);
        if (equity <= 0) revert InsufficientEquity();
        uint256 equityAbs = uint256(equity);
        uint256 maxNotional = Math.mulDiv(equityAbs, maxLeverageBps, BPS_DIVISOR);
        if (pos.sizeUsd > maxNotional) revert LeverageTooHigh();

        uint256 maintenanceRequirement = _maintenanceRequirement(pos.sizeUsd);
        if (equityAbs < maintenanceRequirement) revert InsufficientEquity();
    }

    function _maintenanceRequirement(uint256 sizeUsd) internal view returns (uint256) {
        return Math.mulDiv(sizeUsd, maintenanceMarginBps, BPS_DIVISOR);
    }

    function _calcPnl(
        bool isLong,
        uint256 sizeUsd,
        uint256 entryPrice,
        uint256 price
    ) internal pure returns (int256) {
        if (sizeUsd == 0 || entryPrice == 0 || price == entryPrice) {
            return 0;
        }
        if (isLong) {
            if (price >= entryPrice) {
                uint256 diff = price - entryPrice;
                uint256 pnl = Math.mulDiv(sizeUsd, diff, entryPrice);
                return int256(pnl);
            } else {
                uint256 diff = entryPrice - price;
                uint256 pnl = Math.mulDiv(sizeUsd, diff, entryPrice);
                return -int256(pnl);
            }
        } else {
            if (price <= entryPrice) {
                uint256 diff = entryPrice - price;
                uint256 pnl = Math.mulDiv(sizeUsd, diff, entryPrice);
                return int256(pnl);
            } else {
                uint256 diff = price - entryPrice;
                uint256 pnl = Math.mulDiv(sizeUsd, diff, entryPrice);
                return -int256(pnl);
            }
        }
    }

    function _weightedPrice(
        uint256 oldPrice,
        uint256 oldSize,
        uint256 newPrice,
        uint256 newSize
    ) internal pure returns (uint256) {
        if (oldSize == 0) return newPrice;
        uint256 total = oldSize + newSize;
        uint256 weighted = Math.mulDiv(oldPrice, oldSize, total) + Math.mulDiv(newPrice, newSize, total);
        return weighted;
    }

    function _getIndexPrice() internal view returns (uint256) {
        int256 answer = oracle.latestAnswer();
        if (answer <= 0) revert InvalidPrice();
        uint256 ts = oracle.latestTimestamp();
        if (oracleStaleThreshold > 0 && block.timestamp - ts > oracleStaleThreshold) revert OracleStale();
        return uint256(answer) * PRICE_SCALE;
    }

    function _accrueYield(uint256 elapsedSeconds) internal returns (uint256 yieldGenerated) {
        if (aumUsd == 0 || aprBps == 0 || elapsedSeconds == 0) {
            return 0;
        }
        yieldGenerated = Math.mulDiv(aumUsd, aprBps * elapsedSeconds, BPS_DIVISOR * YEAR_IN_SECONDS);
        if (yieldGenerated > 0) {
            yieldReserveUsd += yieldGenerated;
            try marginToken.mintTo(address(this), yieldGenerated) {} catch {
                revert MintFailed();
            }
        }
    }

    function _currentFundingIndex(bool isLong) internal view returns (int256) {
        return isLong ? cumFundingLongIndex : cumFundingShortIndex;
    }

    function _pendingFunding(Position storage pos) internal view returns (int256) {
        if (pos.sizeUsd == 0) return 0;
        int256 currentIndex = _currentFundingIndex(pos.isLong);
        int256 delta = currentIndex - pos.fundingEntryIndex;
        if (delta == 0) return 0;
        return (int256(pos.sizeUsd) * delta) / int256(ONE);
    }

    function _unrealizedPnlInt(Position storage pos, uint256 price) internal view returns (int256) {
        if (pos.sizeUsd == 0 || pos.entryPrice == 0) return 0;
        return _calcPnl(pos.isLong, pos.sizeUsd, pos.entryPrice, price);
    }

    function _equityInt(Position storage pos, uint256 price) internal view returns (int256) {
        int256 pendingFunding = _pendingFunding(pos);
        int256 unrealized = _unrealizedPnlInt(pos, price);
        return _equityIntWithComponents(pos, pendingFunding, unrealized);
    }

    function _equityIntWithComponents(
        Position storage pos,
        int256 pendingFunding,
        int256 unrealized
    ) internal view returns (int256) {
        return int256(pos.marginUsd) + pos.fundingAccruedUsd + pendingFunding + unrealized;
    }

    function _maxZero(int256 value) internal pure returns (int256) {
        return value > 0 ? value : int256(0);
    }
}
