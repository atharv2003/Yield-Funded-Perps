import { MarketSnapshot } from "@/types";

const usd = (value: number) => BigInt(Math.round(value * 1e18));
const price = (value: number) => BigInt(Math.round(value * 1e8));
const coveragePctToWad = (value: number) => BigInt(Math.round(value * 1e16));

const now = Math.floor(Date.now() / 1000);

const buildSnapshot = ({
  oiLong,
  oiShort,
  aum,
  coveragePct,
  fundingNeed,
  yieldUsd,
  frHourBps,
  label,
}: {
  oiLong: number;
  oiShort: number;
  aum: number;
  coveragePct: number;
  fundingNeed: number;
  yieldUsd: number;
  frHourBps: number;
  label: string;
}): MarketSnapshot => ({
  indexPrice: price(3500),
  oiLongUsd: usd(oiLong),
  oiShortUsd: usd(oiShort),
  aumUsd: usd(aum),
  intervalSeconds: 60,
  aprBps: 1000,
  kSensitivityBps: 200,
  fundingRateMaxBpsPerHour: 100,
  maxLeverageBps: 50000,
  maintenanceMarginBps: 625,
  maxOpenInterestUsd: usd(10_000_000),
  maxImbalanceUsd: usd(5_000_000),
  lastSettleTs: now - 30,
  lastFundingNeedUsd: usd(fundingNeed),
  lastYieldGeneratedUsd: usd(yieldUsd),
  lastYieldUsedUsd: usd(Math.min(yieldUsd, fundingNeed)),
  lastCoveragePct1e18: coveragePctToWad(coveragePct),
  lastFrPerHourBps: frHourBps,
  lastFrPerIntervalBps: frHourBps,
  lastElapsedSeconds: 60,
  coverageHistory: [
    {
      timestamp: now - 180,
      coveragePct: coveragePct * 0.8,
      oiLong: usd(oiLong * 0.9),
      oiShort: usd(oiShort * 0.9),
      fundingNeedUsd: usd(fundingNeed * 0.9),
      yieldUsd: usd(yieldUsd * 0.9),
    },
    {
      timestamp: now - 60,
      coveragePct,
      oiLong: usd(oiLong),
      oiShort: usd(oiShort),
      fundingNeedUsd: usd(fundingNeed),
      yieldUsd: usd(yieldUsd),
    },
  ],
  yieldReserveUsd: usd(yieldUsd * 0.2),
  cumFundingLongIndex: 0n,
  cumFundingShortIndex: 0n,
  oracleLastUpdatedTs: now - 10,
  oracleStaleThreshold: 180,
  source: label as "snapshot",
});

export const SNAPSHOT_SETS: Record<"low" | "high", MarketSnapshot[]> = {
  low: [
    buildSnapshot({
      label: "snapshot",
      oiLong: 1_200_000,
      oiShort: 800_000,
      aum: 2_000_000,
      coveragePct: 19,
      fundingNeed: 120,
      yieldUsd: 22.83,
      frHourBps: 30,
    }),
    buildSnapshot({
      label: "snapshot",
      oiLong: 1_300_000,
      oiShort: 700_000,
      aum: 1_800_000,
      coveragePct: 24,
      fundingNeed: 140,
      yieldUsd: 28,
      frHourBps: 32,
    }),
  ],
  high: [
    buildSnapshot({
      label: "snapshot",
      oiLong: 1_200_000,
      oiShort: 800_000,
      aum: 7_600_000,
      coveragePct: 72,
      fundingNeed: 120,
      yieldUsd: 86,
      frHourBps: 30,
    }),
    buildSnapshot({
      label: "snapshot",
      oiLong: 1_100_000,
      oiShort: 900_000,
      aum: 8_000_000,
      coveragePct: 95,
      fundingNeed: 80,
      yieldUsd: 76,
      frHourBps: 22,
    }),
  ],
};

export type SnapshotKey = keyof typeof SNAPSHOT_SETS;
