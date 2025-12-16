import { useState } from "react";
import { formatNumber } from "@/lib/format";

type Props = {
  price: bigint;
  lastUpdated: number;
  isOwner: boolean;
  onSetPrice: (price: bigint) => Promise<unknown>;
  pending: boolean;
};

export function OracleCard({ price, lastUpdated, isOwner, onSetPrice, pending }: Props) {
  const [input, setInput] = useState("");
  const secondsAgo = Math.max(0, Math.floor(Date.now() / 1000) - lastUpdated);
  const priceDisplay = `$${formatNumber(Number(price) / 1e8, 2)}`;

  return (
    <div className="card">
      <h3>Index oracle</h3>
      <p className="muted">Demo-only oracle for predictable pricing. Keep it fresh before each trade.</p>
      <p style={{ marginBottom: 6 }}>Current price: {priceDisplay}</p>
      <p className={secondsAgo > 120 ? "danger-text" : "muted"}>Updated {secondsAgo}s ago</p>
      {isOwner ? (
        <>
          <label>
            <span className="muted">Set new price (USD)</span>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="3500" />
          </label>
          <button
            style={{ marginTop: 12 }}
            onClick={() => {
              const val = Number(input);
              if (!val || val <= 0) return;
              onSetPrice(BigInt(Math.round(val * 1e8)));
            }}
            disabled={pending}
          >
            {pending ? "Updating..." : "Push price"}
          </button>
        </>
      ) : (
        <p className="muted">Only the oracle owner wallet can push demo prices.</p>
      )}
    </div>
  );
}
