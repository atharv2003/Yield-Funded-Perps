import { FundingPreview, MarketSnapshot, PositionSnapshot } from "@/types";
import { formatUsd } from "@/lib/format";

type Props = {
  snapshot?: MarketSnapshot;
  preview: FundingPreview;
  position?: PositionSnapshot;
  intervalFunding: { amountUsd: bigint; isCredit: boolean };
  secondsUntilNext: number;
};

export function AiExplainerPanel({ snapshot, preview, position, intervalFunding, secondsUntilNext }: Props) {
  const brief = buildBrief(snapshot, preview, position, intervalFunding, secondsUntilNext);

  return (
    <div className="card ai-panel">
      <h3>Claude explainer</h3>
      <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
        Short, objective narration for the demo script.
      </p>
      <ul>
        {brief.map((line, idx) => (
          <li key={idx}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

function buildBrief(
  snapshot?: MarketSnapshot,
  preview?: FundingPreview,
  position?: PositionSnapshot,
  intervalFunding?: { amountUsd: bigint; isCredit: boolean },
  secondsUntilNext?: number,
) {
  if (!snapshot || !preview) return ["Market data unavailable. Update the oracle to proceed."];

  const lines: string[] = [];
  const deltaPct = snapshot.oiLongUsd + snapshot.oiShortUsd > 0n ? Number(preview.deltaOiUsd * 100n / (snapshot.oiLongUsd + snapshot.oiShortUsd)) : 0;
  lines.push(`Market ${preview.heavySide ? `${preview.heavySide}-heavy` : "balanced"}; ΔOI ${formatUsd(preview.deltaOiUsd)} (~${deltaPct.toFixed(1)}% of book).`);
  lines.push(`Funding rate ${preview.frHourBps || snapshot.lastFrPerHourBps} bps/hr; interval ${snapshot.intervalSeconds}s.`);
  lines.push(
    `Need ${formatUsd(preview.fundingNeedUsd || snapshot.lastFundingNeedUsd)}; yield ${formatUsd(preview.yieldPotentialUsd || snapshot.lastYieldUsedUsd)}; coverage ${Math.min(
      preview.coveragePct || Number(snapshot.lastCoveragePct1e18) / 1e16,
      100,
    ).toFixed(0)}%.`,
  );

  if (position?.hasPosition) {
    lines.push(
      `Your ${position.isLong ? "long" : "short"} size ${formatUsd(position.sizeUsd)} @ $${(Number(position.entryPrice) / 1e18).toFixed(2)} with margin ${formatUsd(
        position.marginUsd,
      )}.`,
    );
    const interval = intervalFunding?.amountUsd ?? 0n;
    lines.push(
      interval > 0n
        ? `${intervalFunding?.isCredit ? "Credit" : "Debit"} this interval ${formatUsd(interval)} (yield covered the ${intervalFunding?.isCredit ? "payout" : "cost"}).`
        : "No funding owed until a counterparty appears.",
    );
  } else {
    lines.push("No open position yet; funding impact is in standby.");
  }

  const caution =
    (preview.coveragePct || Number(snapshot.lastCoveragePct1e18) / 1e16) < 50
      ? "Caution: coverage < 50%; heavy side still pays most of the fee."
      : position && Number(position.leverageX1e4) / 10_000 > 3
        ? "Caution: leverage above 3× raises liquidation risk."
        : "Keep oracle fresh to avoid stale-price pauses.";
  lines.push(caution);

  lines.push(secondsUntilNext === 0 ? "Action: run Settle now." : `Action: wait ${secondsUntilNext}s or toggle auto-settle.`);

  // Enforce ≤120 words total
  const words: string[] = [];
  const clipped: string[] = [];
  for (const line of lines) {
    const candidate = line.trim().split(/\s+/);
    if (words.length + candidate.length > 120) break;
    words.push(...candidate);
    clipped.push(line);
  }

  return clipped;
}
