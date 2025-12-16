import { formatUsd } from "@/lib/format";

type Props = {
  balance: bigint;
  cooldown: bigint;
  lastMintTimestamp: bigint;
  onMint: () => Promise<unknown>;
  pending: boolean;
};

export function FaucetCard({ balance, cooldown, lastMintTimestamp, onMint, pending }: Props) {
  const now = Math.floor(Date.now() / 1000);
  const nextAvailable = Number(lastMintTimestamp + cooldown - BigInt(now));
  const seconds = Math.max(0, nextAvailable);

  return (
    <div className="card">
      <h3>LiquidUSD Faucet</h3>
      <p className="muted">Mint 1,000 LUSDd per minute for demo use. This is a testnet faucet only.</p>
      <p>Balance: {formatUsd(balance)}</p>
      <button onClick={onMint} disabled={pending || seconds > 0}>
        {pending ? "Minting..." : seconds > 0 ? `Cooldown ${seconds}s` : "Mint 1,000 LUSDd"}
      </button>
    </div>
  );
}
