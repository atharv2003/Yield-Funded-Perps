"use client";

import { useEffect, useMemo, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { useMarketData } from "@/hooks/useMarketData";
import { usePositionData } from "@/hooks/usePositionData";
import { usePerpActions } from "@/hooks/usePerpActions";
import { computeUserFundingThisInterval } from "@/lib/calculations";
import { formatPercentFromBps, formatTimeDistance } from "@/lib/format";
import { FundingMeterCard } from "@/components/panels/FundingMeterCard";
import { MarketStatusPanel } from "@/components/panels/MarketStatusPanel";
import { PositionCard } from "@/components/panels/PositionCard";
import { ActionsPanel } from "@/components/panels/ActionsPanel";
import { AnalyticsPanel } from "@/components/panels/AnalyticsPanel";
import { AiExplainerPanel } from "@/components/panels/AiExplainerPanel";
import { RiskRibbon } from "@/components/panels/RiskRibbon";
import { DemoControlsPanel } from "@/components/panels/DemoControlsPanel";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { useDemoStore } from "@/store/demoStore";

export function TradePage() {
  const { address } = useAccount();
  const [autoSettle, setAutoSettle] = useState(false);
  const { snapshot, preview, isLoading, refresh: refreshMarket, canSettle, secondsUntilNext, isSnapshotMode, advanceSnapshot } = useMarketData();
  const { data: position, mutate: refreshPosition } = usePositionData();
  const demoStore = useDemoStore();

  const actions = usePerpActions(() => {
    refreshMarket();
    refreshPosition();
  });

  const handleSettle = () => {
    if (isSnapshotMode) {
      advanceSnapshot();
      return Promise.resolve();
    }
    return actions.settle();
  };

  useEffect(() => {
    if (!isSnapshotMode && autoSettle && canSettle && actions.pendingAction !== "settle") {
      actions
        .settle()
        .then(() => {
          refreshMarket();
        })
        .catch(() => setAutoSettle(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSettle, canSettle, isSnapshotMode]);

  const userFundingInterval = useMemo(
    () => computeUserFundingThisInterval(snapshot, preview, position),
    [snapshot, preview, position],
  );

  return (
    <div className="page">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <p className="heading">Yield-Funded Perps</p>
          <p className="subheading">LiquidUSD margin + native yield offsets perp funding in real time.</p>
        </div>
        <ConnectButton />
      </header>

      <div className="banner">
        <span>Prototype on testnet • Educational only • Not financial advice</span>
        <div className="badge-row">
          {isSnapshotMode && <span className="pill warning">Snapshot mode</span>}
          {demoStore.freezeMeter && <span className="pill warning">Meter frozen</span>}
        </div>
      </div>

      <RiskRibbon snapshot={snapshot} />

      {demoStore.errorMessage && (
        <ErrorBanner
          message={demoStore.errorMessage}
          onRetry={() => refreshMarket()}
          onSnapshot={() => demoStore.useSnapshot("low")}
        />
      )}

      <div className="grid two" style={{ marginTop: 24 }}>
        <MarketStatusPanel
          snapshot={snapshot}
          preview={preview}
          secondsUntilNext={secondsUntilNext}
          canSettle={canSettle}
          onSettle={handleSettle}
          settling={actions.pendingAction === "settle"}
          autoSettle={autoSettle}
          onToggleAuto={setAutoSettle}
          isLoading={isLoading}
          isSnapshotMode={isSnapshotMode}
        />
        <FundingMeterCard snapshot={snapshot} preview={preview} />
      </div>

      <div className="grid two" style={{ marginTop: 24 }}>
        <PositionCard
          snapshot={snapshot}
          position={position}
          intervalFunding={userFundingInterval}
          canSettle={canSettle}
          secondsUntilNext={secondsUntilNext}
        />
        <ActionsPanel
          snapshot={snapshot}
          position={position}
          pendingAction={actions.pendingAction}
          error={actions.error}
          onDeposit={actions.deposit}
          onWithdraw={actions.withdraw}
          onOpen={actions.openPosition}
          onClose={actions.closePosition}
          onApprove={actions.approveLusd}
          canSettle={canSettle}
          secondsUntilNext={secondsUntilNext}
          address={address}
        />
      </div>

      <div className="grid two" style={{ marginTop: 24 }}>
        <AnalyticsPanel snapshot={snapshot} preview={preview} />
        <AiExplainerPanel
          snapshot={snapshot}
          preview={preview}
          position={position}
          intervalFunding={userFundingInterval}
          secondsUntilNext={secondsUntilNext}
        />
      </div>

      <DemoControlsPanel actions={actions} snapshot={snapshot} />

      <footer style={{ marginTop: 40, color: "var(--text-muted)", fontSize: 13 }}>
        Funding interval {snapshot?.intervalSeconds ?? 0}s - FR cap {snapshot ? formatPercentFromBps(snapshot.fundingRateMaxBpsPerHour) : "-"} - Next settle in {formatTimeDistance(secondsUntilNext)}
      </footer>
    </div>
  );
}
