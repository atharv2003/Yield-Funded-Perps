"use client";

import { create } from "zustand";
import { SNAPSHOT_SETS, SnapshotKey } from "@/lib/snapshots";

type CoverageStats = {
  min: number | null;
  max: number | null;
  sum: number;
  samples: number;
  yieldTotal: bigint;
  savingsTotal: bigint;
  latencyAvg: number;
};

type DemoState = {
  snapshotMode: SnapshotKey | null;
  playbackIndex: number;
  freezeMeter: boolean;
  lastRecordedTs: number;
  coverageStats: CoverageStats;
  errorMessage?: string;
  useSnapshot: (key: SnapshotKey) => void;
  exitSnapshot: () => void;
  advanceSnapshot: () => void;
  toggleFreeze: () => void;
  recordInterval: (payload: { timestamp: number; coveragePct: number; fundingNeedUsd: bigint; yieldUsd: bigint; elapsedSeconds: number }) => void;
  setError: (message?: string) => void;
};

const initialStats: CoverageStats = {
  min: null,
  max: null,
  sum: 0,
  samples: 0,
  yieldTotal: 0n,
  savingsTotal: 0n,
  latencyAvg: 0,
};

export const useDemoStore = create<DemoState>((set, get) => ({
  snapshotMode: null,
  playbackIndex: 0,
  freezeMeter: false,
  lastRecordedTs: 0,
  coverageStats: initialStats,
  useSnapshot: (key) =>
    set({
      snapshotMode: key,
      playbackIndex: 0,
      errorMessage: undefined,
    }),
  exitSnapshot: () =>
    set({
      snapshotMode: null,
      playbackIndex: 0,
    }),
  advanceSnapshot: () =>
    set((state) => {
      if (!state.snapshotMode) return state;
      const frames = SNAPSHOT_SETS[state.snapshotMode];
      return {
        playbackIndex: (state.playbackIndex + 1) % frames.length,
      };
    }),
  toggleFreeze: () =>
    set((state) => ({
      freezeMeter: !state.freezeMeter,
    })),
  recordInterval: ({ timestamp, coveragePct, fundingNeedUsd, yieldUsd, elapsedSeconds }) =>
    set((state) => {
      if (!timestamp || timestamp === state.lastRecordedTs) return state;
      const coverageMin = state.coverageStats.min === null ? coveragePct : Math.min(state.coverageStats.min, coveragePct);
      const coverageMax = state.coverageStats.max === null ? coveragePct : Math.max(state.coverageStats.max, coveragePct);
      const samples = state.coverageStats.samples + 1;
      const sum = state.coverageStats.sum + coveragePct;
      const latencyAvg = (state.coverageStats.latencyAvg * state.coverageStats.samples + elapsedSeconds) / samples;
      return {
        lastRecordedTs: timestamp,
        coverageStats: {
          min: coverageMin,
          max: coverageMax,
          sum,
          samples,
          yieldTotal: state.coverageStats.yieldTotal + yieldUsd,
          savingsTotal: state.coverageStats.savingsTotal + yieldUsd,
          latencyAvg,
        },
      };
    }),
  setError: (message) =>
    set({
      errorMessage: message,
    }),
}));

export const getSnapshotFrame = (key: SnapshotKey, index: number) => {
  const frames = SNAPSHOT_SETS[key];
  return frames[(index + frames.length) % frames.length];
};
