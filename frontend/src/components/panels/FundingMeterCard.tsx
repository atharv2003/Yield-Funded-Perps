import { FundingPreview, MarketSnapshot } from "@/types";
import { formatUsd } from "@/lib/format";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

const coverageColor = (value: number) => {
  if (value < 30) return "var(--danger)";
  if (value < 70) return "var(--warning)";
  return "var(--success)";
};

type Props = {
  snapshot?: MarketSnapshot;
  preview: FundingPreview;
};

export function FundingMeterCard({ snapshot, preview }: Props) {
  const coverageRaw = preview.coveragePct || Number(snapshot ? Number(snapshot.lastCoveragePct1e18) / 1e16 : 0);
  const coverage = Math.min(Math.max(coverageRaw, 0), 100);
  const required = preview.fundingNeedUsd || snapshot?.lastFundingNeedUsd || 0n;
  const yieldAvailable = preview.yieldPotentialUsd || snapshot?.lastYieldGeneratedUsd || 0n;
  const uncovered = required > yieldAvailable ? required - yieldAvailable : 0n;
  const fill = `${(coverage / 100) * 360}deg`;
  const color = coverageColor(coverage);
  const frInterval = preview.frIntervalBps || snapshot?.lastFrPerIntervalBps || 0;
  const deltaOi = preview.deltaOiUsd;

  return (
    <div className="card" style={{ display: "flex", gap: 24, alignItems: "center" }}>
      <div className="meter" style={{ ["--meter-fill" as string]: fill, ["--meter-color" as string]: color }}>
        <div style={{ textAlign: "center" }}>
          <div className="meter-value">{coverage.toFixed(0)}%</div>
          <div className="meter-subtitle">Funding covered</div>
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <h3>
          Funding covered by LiquidUSD yield
          <InfoTooltip
            lines={[
              `ΔOI = ${formatUsd(deltaOi)}`,
              `FR_interval = ${frInterval} bps`,
              `Need = ${formatUsd(required)}; Yield = ${formatUsd(yieldAvailable)}; Coverage = ${(coverage).toFixed(0)}%`,
            ]}
          />
        </h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Meter colors: &lt;30% danger, 30–69% caution, ≥70% fully green. When yield exceeds funding, the meter clamps at 100%.
        </p>
        <p style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          Required {formatUsd(required)} • Yield {formatUsd(yieldAvailable)} • Uncovered {formatUsd(uncovered)}
        </p>
      </div>
    </div>
  );
}
