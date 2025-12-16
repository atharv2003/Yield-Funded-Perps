"use client";

import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useSetupData } from "@/hooks/useSetupData";
import { usePerpActions } from "@/hooks/usePerpActions";
import { FaucetCard } from "@/components/cards/FaucetCard";
import { OracleCard } from "@/components/cards/OracleCard";

export function SetupPage() {
  const { address } = useAccount();
  const { faucet, oracle } = useSetupData();
  const actions = usePerpActions(() => {
    faucet.mutate();
    oracle.mutate();
  });

  return (
    <div className="page">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <p className="heading">Setup utilities</p>
          <p className="subheading">Faucet + oracle tools for local demos.</p>
        </div>
        <ConnectButton />
      </header>

      {!address && <p className="muted">Connect a wallet to mint LUSDd or update the oracle.</p>}

      <div className="grid two">
        <FaucetCard
          balance={faucet.data?.balance ?? 0n}
          cooldown={faucet.data?.cooldown ?? 0n}
          lastMintTimestamp={faucet.data?.lastMintTimestamp ?? 0n}
          onMint={actions.faucetMint}
          pending={actions.pendingAction === "faucet"}
        />
        <OracleCard
          price={oracle.data?.price ?? 0n}
          lastUpdated={oracle.data?.lastUpdated ?? 0}
          isOwner={address?.toLowerCase() === oracle.data?.owner?.toLowerCase()}
          onSetPrice={actions.setOraclePrice}
          pending={actions.pendingAction === "setPrice"}
        />
      </div>
    </div>
  );
}
