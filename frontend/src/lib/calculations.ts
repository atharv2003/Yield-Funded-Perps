import { MarketSnapshot, FundingPreview, PositionSnapshot } from "@/types";
import { USD_DECIMALS } from "./contracts";

const BPS_DIVISOR = 10_000n;
const YEAR_IN_SECONDS = 365n * 24n * 60n * 60n;

export function computeFundingPreview(snapshot?: MarketSnapshot): FundingPreview {
  if (!snapshot || snapshot.oiLongUsd === 0n || snapshot.oiShortUsd === 0n) {
    return {
      deltaOiUsd: 0n,
      totalOiUsd: 0n,
      frHourBps: 0,
      frIntervalBps: 0,
      fundingNeedUsd: 0n,
      yieldPotentialUsd: 0n,
      coveragePct: 0,
      heavySide: null,
      lightSide: null,
    };
  }

  const delta = snapshot.oiLongUsd > snapshot.oiShortUsd ? snapshot.oiLongUsd - snapshot.oiShortUsd : snapshot.oiShortUsd - snapshot.oiLongUsd;
  const total = snapshot.oiLongUsd + snapshot.oiShortUsd;
  const heavySide = snapshot.oiLongUsd >= snapshot.oiShortUsd ? "long" : "short";
  const lightSide = heavySide === "long" ? "short" : "long";

  const frHourRaw = Number((BigInt(snapshot.kSensitivityBps) * delta) / (total + 1n));
  const frHourBps = Math.min(snapshot.fundingRateMaxBpsPerHour, frHourRaw);

  const secondsSinceSettle = Math.max(0, Math.floor(Date.now() / 1000 - snapshot.lastSettleTs));
  const elapsedSeconds = Math.min(snapshot.intervalSeconds, secondsSinceSettle);
  const frIntervalBps = Math.floor((frHourBps * elapsedSeconds) / 3600);

  const fundingNeedUsd = (delta * BigInt(frIntervalBps)) / BPS_DIVISOR;
  const yieldPotentialUsd = (snapshot.aumUsd * BigInt(snapshot.aprBps) * BigInt(elapsedSeconds)) / (BPS_DIVISOR * YEAR_IN_SECONDS);
  const coveragePct = fundingNeedUsd === 0n ? 0 : Number((yieldPotentialUsd * 10000n) / fundingNeedUsd) / 100;

  return {
    deltaOiUsd: delta,
    totalOiUsd: total,
    frHourBps,
    frIntervalBps,
    fundingNeedUsd,
    yieldPotentialUsd,
    coveragePct: Math.min(coveragePct, 100),
    heavySide,
    lightSide,
  };
}

export function computeUserFundingThisInterval(snapshot: MarketSnapshot | undefined, preview: FundingPreview, position: PositionSnapshot | undefined) {
  if (!snapshot || !position || !position.hasPosition || preview.deltaOiUsd === 0n) {
    return { amountUsd: 0n, isCredit: true };
  }

  const lightSide = preview.lightSide;
  const isLight = (position.isLong && lightSide === "long") || (!position.isLong && lightSide === "short");

  if (!lightSide) {
    return { amountUsd: 0n, isCredit: true };
  }

  const lightOi = lightSide === "long" ? snapshot.oiLongUsd : snapshot.oiShortUsd;
  const heavyOi = lightSide === "long" ? snapshot.oiShortUsd : snapshot.oiLongUsd;

  if (lightOi === 0n || heavyOi === 0n) {
    return { amountUsd: 0n, isCredit: true };
  }

  const frIntervalBps = BigInt(Math.max(preview.frIntervalBps, snapshot.lastFrPerIntervalBps));
  const fundingNeed = (preview.deltaOiUsd * frIntervalBps) / BPS_DIVISOR;

  if (fundingNeed === 0n) {
    return { amountUsd: 0n, isCredit: true };
  }

  const coverageWad = snapshot.lastCoveragePct1e18 === 0n ? BigInt(Math.floor(preview.coveragePct * 1e16)) : snapshot.lastCoveragePct1e18;
  const coverage = Number(coverageWad) / 1e16;

  if (isLight) {
    const perUsd = (preview.deltaOiUsd * frIntervalBps) / (lightOi * BPS_DIVISOR);
    const credit = (position.sizeUsd * perUsd);
    return { amountUsd: credit, isCredit: true, coverage };
  }

  const uncoveredPct = Math.max(0, 1 - coverage / 100);
  const perUsd = ((preview.deltaOiUsd * frIntervalBps) / (heavyOi * BPS_DIVISOR));
  const debit = (position.sizeUsd * perUsd * BigInt(Math.round(uncoveredPct * 1e4))) / 1_0000n;
  return { amountUsd: debit, isCredit: false, coverage };
}

export function computeLiquidationPrice(snapshot: MarketSnapshot | undefined, position: PositionSnapshot | undefined) {
  if (!snapshot || !position || !position.hasPosition || position.entryPrice === 0n || position.sizeUsd === 0n) {
    return null;
  }

  const maintenance = Number(snapshot.maintenanceMarginBps) / 10_000;
  const margin = Number(position.marginUsd) / 1e18;
  const funding = Number(position.fundingAccruedUsd + position.pendingFundingUsd) / 1e18;
  const size = Number(position.sizeUsd) / 1e18;
  const entry = Number(position.entryPrice) / 1e18;

  const numerator = position.isLong ? 1 + maintenance - (margin + funding) / size : 1 - maintenance - (margin + funding) / size;
  const liqPrice = entry * numerator;
  if (liqPrice <= 0 || !isFinite(liqPrice)) {
    return null;
  }
  return liqPrice;
}

export function normalizeBigInt(value: bigint, decimals = USD_DECIMALS) {
  return Number(value) / 10 ** decimals;
}
