import { formatUnits, parseUnits } from "viem";
import { USD_DECIMALS } from "./contracts";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

export function formatUsd(value: bigint | number, opts?: { compact?: boolean; fractionDigits?: number }) {
  const num = typeof value === "bigint" ? Number(formatUnits(value, USD_DECIMALS)) : Number(value);
  if (opts?.compact) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: opts.fractionDigits ?? 2,
    }).format(num);
  }
  return currencyFormatter.format(num);
}

export function formatNumber(value: bigint | number, fractionDigits = 2) {
  const num = typeof value === "bigint" ? Number(value) : value;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: fractionDigits }).format(num);
}

export function formatPercentFromBps(bps: number, fractionDigits = 2) {
  return `${(bps / 100).toFixed(fractionDigits)}%`;
}

export function toUsdBigInt(value: string) {
  if (!value) return 0n;
  return parseUnits(value, USD_DECIMALS);
}

export function fromUsdBigInt(value: bigint, fractionDigits = 2) {
  return Number(formatUnits(value, USD_DECIMALS)).toFixed(fractionDigits);
}

export function formatTimeDistance(seconds: number) {
  if (seconds <= 0) return "ready";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${mins}m ${sec}s`;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
