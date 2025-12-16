export type Nullable<T> = T | null;

export interface MarketSnapshot {
  indexPrice: bigint;
  oiLongUsd: bigint;
  oiShortUsd: bigint;
  aumUsd: bigint;
  intervalSeconds: number;
  aprBps: number;
  kSensitivityBps: number;
  fundingRateMaxBpsPerHour: number;
  maxLeverageBps: number;
  maintenanceMarginBps: number;
  maxOpenInterestUsd: bigint;
  maxImbalanceUsd: bigint;
  lastSettleTs: number;
  lastFundingNeedUsd: bigint;
  lastYieldGeneratedUsd: bigint;
  lastYieldUsedUsd: bigint;
  lastCoveragePct1e18: bigint;
  lastFrPerHourBps: number;
  lastFrPerIntervalBps: number;
  lastElapsedSeconds: number;
  coverageHistory: FundingTelemetry[];
  yieldReserveUsd: bigint;
  cumFundingLongIndex: bigint;
  cumFundingShortIndex: bigint;
  oracleLastUpdatedTs: number;
  oracleStaleThreshold: number;
  source?: "live" | "snapshot";
}

export interface FundingTelemetry {
  timestamp: number;
  coveragePct: number;
  oiLong: bigint;
  oiShort: bigint;
  fundingNeedUsd: bigint;
  yieldUsd: bigint;
}

export interface FundingPreview {
  deltaOiUsd: bigint;
  totalOiUsd: bigint;
  frHourBps: number;
  frIntervalBps: number;
  fundingNeedUsd: bigint;
  yieldPotentialUsd: bigint;
  coveragePct: number;
  heavySide: "long" | "short" | null;
  lightSide: "long" | "short" | null;
}

export interface PositionSnapshot {
  hasPosition: boolean;
  isLong: boolean;
  sizeUsd: bigint;
  entryPrice: bigint;
  marginUsd: bigint;
  fundingAccruedUsd: bigint;
  pendingFundingUsd: bigint;
  unrealizedPnlUsd: bigint;
  equityUsd: bigint;
  leverageX1e4: bigint;
}
