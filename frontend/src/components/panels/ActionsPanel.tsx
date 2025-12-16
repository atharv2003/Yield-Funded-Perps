import { useMemo, useState } from "react";
import { MarketSnapshot, PositionSnapshot } from "@/types";
import { CONTRACTS } from "@/lib/contracts";
import { formatUsd, toUsdBigInt } from "@/lib/format";

const MAX_UINT256 = (1n << 256n) - 1n;

type Props = {
  snapshot?: MarketSnapshot;
  position?: PositionSnapshot;
  pendingAction: string | null;
  error: string | null;
  onDeposit: (amount: bigint) => Promise<unknown>;
  onWithdraw: (amount: bigint) => Promise<unknown>;
  onOpen: (isLong: boolean, sizeUsd: bigint) => Promise<unknown>;
  onClose: (sizeUsd: bigint) => Promise<unknown>;
  onApprove: (spender: `0x${string}`, amount: bigint) => Promise<unknown>;
  canSettle: boolean;
  secondsUntilNext: number;
  address?: string;
};

export function ActionsPanel({
  snapshot,
  position,
  pendingAction,
  error,
  onDeposit,
  onWithdraw,
  onOpen,
  onClose,
  onApprove,
}: Props) {
  const [depositValue, setDepositValue] = useState("1000");
  const [withdrawValue, setWithdrawValue] = useState("500");
  const [tradeSize, setTradeSize] = useState("15000");
  const [leverage, setLeverage] = useState(3);
  const [tradeSide, setTradeSide] = useState<"long" | "short">("long");
  const [closeSize, setCloseSize] = useState("2000");

  const requiredMargin = useMemo(() => {
    const size = Number(tradeSize || 0);
    return size && leverage ? size / leverage : 0;
  }, [tradeSize, leverage]);

  const isPending = (label: string) => pendingAction === label;

  return (
    <div className="card">
      <h3>Actions</h3>
      {error && (
        <p className="danger-text" style={{ fontSize: 13 }}>
          {error}
        </p>
      )}

      <Section title="Margin">
        <div className="grid two">
          <Field label="Deposit (USD)">
            <input value={depositValue} onChange={(e) => setDepositValue(e.target.value)} />
          </Field>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button onClick={() => onDeposit(toUsdBigInt(depositValue))} disabled={isPending("deposit") || Number(depositValue) <= 0}>
              {isPending("deposit") ? "Depositing..." : "Deposit"}
            </button>
            <button
              className="secondary"
              onClick={() => onApprove(CONTRACTS.PERP as `0x${string}`, MAX_UINT256)}
              disabled={isPending("approve")}
            >
              {isPending("approve") ? "Approving..." : "Approve LUSD"}
            </button>
          </div>
        </div>
        <div className="grid two" style={{ marginTop: 12 }}>
          <Field label="Withdraw (USD)">
            <input value={withdrawValue} onChange={(e) => setWithdrawValue(e.target.value)} />
          </Field>
          <button
            className="secondary"
            onClick={() => onWithdraw(toUsdBigInt(withdrawValue))}
            disabled={isPending("withdraw") || Number(withdrawValue) <= 0}
          >
            {isPending("withdraw") ? "Withdrawing..." : "Withdraw"}
          </button>
        </div>
      </Section>

      <Section title="Open position">
        <div className="grid two">
          <Field label="Notional size (USD)">
            <input value={tradeSize} onChange={(e) => setTradeSize(e.target.value)} />
          </Field>
          <Field label="Side">
            <select value={tradeSide} onChange={(e) => setTradeSide(e.target.value as "long" | "short")}>
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </Field>
        </div>
        <Field label={`Target leverage: ${leverage}x (est. margin ${formatUsd(toUsdBigInt(requiredMargin.toString()))})`}>
          <input
            type="range"
            min={1}
            max={snapshot ? Math.max(1, Math.floor(snapshot.maxLeverageBps / 1000)) : 5}
            value={leverage}
            onChange={(e) => setLeverage(Number(e.target.value))}
          />
        </Field>
        <button
          onClick={() => onOpen(tradeSide === "long", toUsdBigInt(tradeSize))}
          disabled={isPending(tradeSide === "long" ? "openLong" : "openShort") || Number(tradeSize) <= 0}
        >
          {isPending(tradeSide === "long" ? "openLong" : "openShort") ? "Submitting..." : `Open ${tradeSide}`}
        </button>
      </Section>

      <Section title="Close / reduce">
        <div className="grid two">
          <Field label="Close size (USD)">
            <input value={closeSize} onChange={(e) => setCloseSize(e.target.value)} />
          </Field>
          <button
            className="secondary"
            onClick={() => onClose(toUsdBigInt(closeSize))}
            disabled={isPending("close") || Number(closeSize) <= 0 || !position?.hasPosition}
          >
            {isPending("close") ? "Closing..." : "Close"}
          </button>
        </div>
      </Section>

      <p className="muted" style={{ fontSize: 12 }}>
        Trades call settle automatically when due. Withdrawals and closes require sufficient equity after accounting for maintenance margin.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <p style={{ margin: "8px 0", fontWeight: 600 }}>{title}</p>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "block" }}>
      <span style={{ display: "block", marginBottom: 6 }} className="muted">
        {label}
      </span>
      {children}
    </label>
  );
}
