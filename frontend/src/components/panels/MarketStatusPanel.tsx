import { ReactNode } from "react";
import { MarketSnapshot, FundingPreview } from "@/types";
import { formatPercentFromBps, formatTimeDistance, formatUsd } from "@/lib/format";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

type Props = {
  snapshot?: MarketSnapshot;
  preview: FundingPreview;
  secondsUntilNext: number;
  canSettle: boolean;
  onSettle: () => Promise<unknown> | void;
  settling: boolean;
  autoSettle: boolean;
  onToggleAuto: (enabled: boolean) => void;
  isLoading: boolean;
  isSnapshotMode?: boolean;
};

export function MarketStatusPanel({
  snapshot,
  preview,
  secondsUntilNext,
  canSettle,
  onSettle,
  settling,
  autoSettle,
  onToggleAuto,
  isLoading,
  isSnapshotMode,
}: Props) {
  const imbalance = preview.deltaOiUsd;
  const frHour = snapshot ? snapshot.lastFrPerHourBps || preview.frHourBps : preview.frHourBps;
  const oracleLag = snapshot ? Math.max(0, Math.floor(Date.now() / 1000 - snapshot.oracleLastUpdatedTs)) : 0;
  const staleYellow = snapshot && oracleLag > snapshot.intervalSeconds;
  const staleRed = snapshot && oracleLag > snapshot.intervalSeconds * 3;

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3>Market status</h3>
        <div className="badge-row">
          <span className="pill accent">APR {snapshot ? snapshot.aprBps / 100 : "-"}%</span>
          {isSnapshotMode && <span className="pill warning">Snapshot playback</span>}
          {snapshot && (
            <span className={`pill ${staleRed ? "danger" : staleYellow ? "warning" : ""}`}>
              {staleRed ? `Price stale ${oracleLag}s` : staleYellow ? `Update soon (${oracleLag}s)` : `Oracle fresh (${oracleLag}s)`}
            </span>
          )}
        </div>
      </div>

      <div className="grid two" style={{ marginTop: 10 }}>
        <Stat label="Index price" value={`$${snapshot ? (Number(snapshot.indexPrice) / 1e8).toFixed(2) : "-"}`} />
        <Stat label="Last settled" value={snapshot ? `${formatTimeDistance(Math.max(0, Math.floor(Date.now() / 1000 - snapshot.lastSettleTs)))} ago` : "-"} />
        <Stat label="OI Long" value={formatUsd(snapshot?.oiLongUsd ?? 0n)} />
        <Stat label="OI Short" value={formatUsd(snapshot?.oiShortUsd ?? 0n)} />
        <Stat
          label={
            <span>
              ΔOI
              <InfoTooltip lines={[`ΔOI = |OI_long − OI_short|`, `= ${formatUsd(imbalance)} in this frame.`]} />
            </span>
          }
          value={formatUsd(imbalance)}
        />
        <Stat
          label={
            <span>
              FR/hour
              <InfoTooltip lines={[`FR = min(FR_max, k × ΔOI / (OI_total + ε))`, `Currently ${formatPercentFromBps(frHour)}.`]} />
            </span>
          }
          value={formatPercentFromBps(frHour)}
        />
      </div>

      <div className="divider" />

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={onSettle} disabled={!canSettle || settling}>
          {settling ? "Settling..." : "Settle now"}
        </button>
        <button className="secondary" onClick={() => onToggleAuto(!autoSettle)}>
          {autoSettle ? "Disable auto-settle" : "Auto-settle interval"}
        </button>
        <span className="pill">{canSettle ? "Ready" : `Next settle in ${formatTimeDistance(secondsUntilNext)}`}</span>
        {isLoading && <span className="pill">Refreshing…</span>}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: ReactNode; value: string }) {
  return (
    <div>
      <p className="muted" style={{ marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{value}</p>
    </div>
  );
}
