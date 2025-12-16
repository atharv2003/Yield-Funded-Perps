import { MarketSnapshot, PositionSnapshot } from "@/types";
import { formatUsd } from "@/lib/format";
import { computeLiquidationPrice } from "@/lib/calculations";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

type Props = {
  snapshot?: MarketSnapshot;
  position?: PositionSnapshot;
  intervalFunding: { amountUsd: bigint; isCredit: boolean };
  canSettle: boolean;
  secondsUntilNext: number;
};

export function PositionCard({ snapshot, position, intervalFunding }: Props) {
  if (!position || !position.hasPosition) {
    return (
      <div className="card">
        <h3>Your position</h3>
        <p className="muted">No open position. Use the Trade actions to go long or short.</p>
      </div>
    );
  }

  const direction = position.isLong ? "Long" : "Short";
  const liqPrice = computeLiquidationPrice(snapshot, position);
  const fundingTotal = position.fundingAccruedUsd + position.pendingFundingUsd;
  const equity = position.equityUsd;
  const leverage = Number(position.leverageX1e4) / 10_000;
  const intervalAmount = intervalFunding.amountUsd;
  const isCredit = intervalFunding.isCredit;

  return (
    <div className="card">
      <h3>Your position</h3>
      <div className="badge-row" style={{ marginBottom: 10 }}>
        <span className="pill accent">{direction}</span>
        <span className="pill">Leverage {leverage.toFixed(2)}x</span>
        <span className={`pill ${isCredit ? "success" : "danger"}`}>
          Funding (this interval): {isCredit ? "+" : "-"}
          {formatUsd(intervalAmount)}
        </span>
      </div>
      <table className="table">
        <tbody>
          <Row label="Size" value={formatUsd(position.sizeUsd)} />
          <Row label="Entry price" value={`$${(Number(position.entryPrice) / 1e18).toFixed(2)}`} />
          <Row label="Margin locked" value={formatUsd(position.marginUsd)} />
          <Row label="Equity" valueClass={equity >= 0 ? "positive" : "negative"} value={formatUsd(equity)} />
          <Row label="uPnL" valueClass={position.unrealizedPnlUsd >= 0n ? "positive" : "negative"} value={formatUsd(position.unrealizedPnlUsd)} />
          <Row label="Funding (total)" value={formatUsd(fundingTotal)} />
          <Row label="Maintenance" value={snapshot ? `${snapshot.maintenanceMarginBps / 100}%` : "-"} />
          <Row
            label={
              <span>
                Liquidation price
                <InfoTooltip
                  lines={[
                    "Long: P_liq = P0 × (1 + m − (M + F) / S)",
                    "Short: P_liq = P0 × (1 − m − (M + F) / S)",
                  ]}
                />
              </span>
            }
            value={liqPrice ? `$${liqPrice.toFixed(2)}` : "-"}
          />
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value, valueClass }: { label: React.ReactNode; value: string; valueClass?: string }) {
  return (
    <tr>
      <td>{label}</td>
      <td style={{ textAlign: "right" }} className={valueClass}>
        {value}
      </td>
    </tr>
  );
}
