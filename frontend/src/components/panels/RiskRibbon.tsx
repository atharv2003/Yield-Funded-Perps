import { MarketSnapshot } from "@/types";
import { formatUsd } from "@/lib/format";

type Props = {
  snapshot?: MarketSnapshot;
};

export function RiskRibbon({ snapshot }: Props) {
  return (
    <div className="badge-row">
      <span className="pill">Max leverage {snapshot ? snapshot.maxLeverageBps / 1000 : 0}×</span>
      <span className="pill">Max OI {snapshot ? formatUsd(snapshot.maxOpenInterestUsd, { compact: true }) : "—"}</span>
      <span className="pill">Max imbalance {snapshot ? formatUsd(snapshot.maxImbalanceUsd, { compact: true }) : "—"}</span>
      <span className="pill warning">Interval {snapshot?.intervalSeconds ?? 0}s</span>
      <span className="pill danger">Testnet demo · Not financial advice</span>
    </div>
  );
}
