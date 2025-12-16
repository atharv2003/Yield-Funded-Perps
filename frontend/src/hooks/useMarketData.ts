import useSWR from "swr";
import { useCallback, useMemo, useRef } from "react";
import { publicClient } from "@/lib/web3";
import { CONTRACTS } from "@/lib/contracts";
import { yieldFundedPerpAbi } from "@/lib/abis/yieldFundedPerp";
import { indexPriceOracleAbi } from "@/lib/abis/indexPriceOracle";
import { MarketSnapshot, FundingTelemetry } from "@/types";
import { computeFundingPreview } from "@/lib/calculations";
import { getSnapshotFrame, useDemoStore } from "@/store/demoStore";

async function fetchMarketSnapshot(): Promise<MarketSnapshot> {
  if (!CONTRACTS.PERP || !CONTRACTS.ORACLE) {
    throw new Error("Contracts not configured");
  }

  const [price, oracleTimestamp, perpData] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "latestAnswer",
    }),
    publicClient.readContract({
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "latestTimestamp",
    }),
    publicClient.multicall({
      allowFailure: false,
      contracts: [
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "oiLongUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "oiShortUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "aumUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "intervalSeconds" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "aprBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "kSensitivityBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "fundingRateMaxBpsPerHour" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "maxLeverageBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "maintenanceMarginBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "maxOpenInterestUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "maxImbalanceUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastSettleTs" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastFundingNeedUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastYieldGeneratedUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastYieldUsedUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastCoveragePct1e18" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastFrPerHourBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastFrPerIntervalBps" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "lastElapsedSeconds" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "yieldReserveUsd" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "cumFundingLongIndex" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "cumFundingShortIndex" },
        { address: CONTRACTS.PERP as `0x${string}`, abi: yieldFundedPerpAbi, functionName: "oracleStaleThreshold" },
      ],
    }),
  ]);

  const [
    oiLongUsd,
    oiShortUsd,
    aumUsd,
    intervalSeconds,
    aprBps,
    kSensitivityBps,
    fundingRateMaxBpsPerHour,
    maxLeverageBps,
    maintenanceMarginBps,
    maxOpenInterestUsd,
    maxImbalanceUsd,
    lastSettleTs,
    lastFundingNeedUsd,
    lastYieldGeneratedUsd,
    lastYieldUsedUsd,
    lastCoveragePct1e18,
    lastFrPerHourBps,
    lastFrPerIntervalBps,
    lastElapsedSeconds,
    yieldReserveUsd,
    cumFundingLongIndex,
    cumFundingShortIndex,
    oracleStaleThreshold,
  ] = (perpData as any).map((entry: any) => entry.result as bigint);

  return {
    indexPrice: price as bigint,
    oiLongUsd,
    oiShortUsd,
    aumUsd,
    intervalSeconds: Number(intervalSeconds),
    aprBps: Number(aprBps),
    kSensitivityBps: Number(kSensitivityBps),
    fundingRateMaxBpsPerHour: Number(fundingRateMaxBpsPerHour),
    maxLeverageBps: Number(maxLeverageBps),
    maintenanceMarginBps: Number(maintenanceMarginBps),
    maxOpenInterestUsd,
    maxImbalanceUsd,
    lastSettleTs: Number(lastSettleTs),
    lastFundingNeedUsd,
    lastYieldGeneratedUsd,
    lastYieldUsedUsd,
    lastCoveragePct1e18,
    lastFrPerHourBps: Number(lastFrPerHourBps),
    lastFrPerIntervalBps: Number(lastFrPerIntervalBps),
    lastElapsedSeconds: Number(lastElapsedSeconds),
    coverageHistory: [],
    yieldReserveUsd,
    cumFundingLongIndex,
    cumFundingShortIndex,
    oracleLastUpdatedTs: Number(oracleTimestamp),
    oracleStaleThreshold: Number(oracleStaleThreshold),
    source: "live",
  };
}

export function useMarketData() {
  const historyRef = useRef<FundingTelemetry[]>([]);
  const frozenRef = useRef<MarketSnapshot>();
  const { snapshotMode, playbackIndex, freezeMeter, advanceSnapshot, recordInterval, setError } = useDemoStore((state) => ({
    snapshotMode: state.snapshotMode,
    playbackIndex: state.playbackIndex,
    freezeMeter: state.freezeMeter,
    advanceSnapshot: state.advanceSnapshot,
    recordInterval: state.recordInterval,
    setError: state.setError,
  }));

  const swrKey = snapshotMode ? null : "market-snapshot";
  const { data, error, isLoading, mutate } = useSWR(swrKey, fetchMarketSnapshot, {
    refreshInterval: 3_000,
    dedupingInterval: 2_000,
  });

  const liveSnapshot = useMemo(() => {
    if (!data) return undefined;
    const coveragePct = Number(data.lastCoveragePct1e18) / 1e16;
    const telemetryEntry: FundingTelemetry = {
      timestamp: data.lastSettleTs,
      coveragePct: isFinite(coveragePct) ? coveragePct : 0,
      oiLong: data.oiLongUsd,
      oiShort: data.oiShortUsd,
      fundingNeedUsd: data.lastFundingNeedUsd,
      yieldUsd: data.lastYieldUsedUsd,
    };
    if (!historyRef.current.find((h) => h.timestamp === telemetryEntry.timestamp) && telemetryEntry.timestamp > 0) {
      historyRef.current = [...historyRef.current.slice(-24), telemetryEntry];
    }
    return {
      ...data,
      coverageHistory: historyRef.current,
    } as MarketSnapshot;
  }, [data]);

  const snapshot = useMemo(() => {
    if (snapshotMode) {
      const frame = getSnapshotFrame(snapshotMode, playbackIndex);
      return frame;
    }
    return liveSnapshot;
  }, [snapshotMode, playbackIndex, liveSnapshot]);

  const effectiveSnapshot = useMemo(() => {
    if (!snapshot) return undefined;
    if (freezeMeter && frozenRef.current) {
      return frozenRef.current;
    }
    frozenRef.current = snapshot;
    return snapshot;
  }, [snapshot, freezeMeter]);

  if (error) {
    setError(error.message);
  } else {
    setError(undefined);
  }

  const preview = useMemo(() => computeFundingPreview(effectiveSnapshot), [effectiveSnapshot]);

  const secondsSinceSettle = effectiveSnapshot ? Math.max(0, Math.floor(Date.now() / 1000 - effectiveSnapshot.lastSettleTs)) : 0;
  const secondsUntilNext = effectiveSnapshot ? Math.max(0, effectiveSnapshot.intervalSeconds - secondsSinceSettle) : 0;
  const canSettle = snapshotMode ? !freezeMeter : effectiveSnapshot ? secondsUntilNext === 0 && !freezeMeter : false;

  if (effectiveSnapshot) {
    recordInterval({
      timestamp: effectiveSnapshot.lastSettleTs,
      coveragePct: Number(effectiveSnapshot.lastCoveragePct1e18) / 1e16,
      fundingNeedUsd: effectiveSnapshot.lastFundingNeedUsd,
      yieldUsd: effectiveSnapshot.lastYieldUsedUsd,
      elapsedSeconds: effectiveSnapshot.lastElapsedSeconds,
    });
  }

  const refresh = useCallback(() => mutate?.(), [mutate]);

  return {
    snapshot: effectiveSnapshot,
    preview,
    isLoading,
    error,
    refresh,
    canSettle,
    secondsUntilNext,
    isSnapshotMode: Boolean(snapshotMode),
    advanceSnapshot,
  };
}
