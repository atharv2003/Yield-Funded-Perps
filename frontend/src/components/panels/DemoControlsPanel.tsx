"use client";

import { useState } from "react";
import { useDemoStore } from "@/store/demoStore";
import { toUsdBigInt } from "@/lib/format";
import { MarketSnapshot } from "@/types";
import { usePerpActions } from "@/hooks/usePerpActions";

type Props = {
  actions: ReturnType<typeof usePerpActions>;
  snapshot?: MarketSnapshot;
};

const DEMO_NOTIONAL = toUsdBigInt("50000");
const DEMO_AUM_BOOST = toUsdBigInt("1000000");

export function DemoControlsPanel({ actions, snapshot }: Props) {
  const [open, setOpen] = useState(false);
  const { snapshotMode, useSnapshot, exitSnapshot, advanceSnapshot, freezeMeter, toggleFreeze } = useDemoStore((state) => ({
    snapshotMode: state.snapshotMode,
    useSnapshot: state.useSnapshot,
    exitSnapshot: state.exitSnapshot,
    advanceSnapshot: state.advanceSnapshot,
    freezeMeter: state.freezeMeter,
    toggleFreeze: state.toggleFreeze,
  }));

  const handleNudge = async (delta: number) => {
    if (!snapshot?.indexPrice) return;
    const current = Number(snapshot.indexPrice);
    const updated = Math.max(1, Math.round(current * (1 + delta)));
    await actions.setOraclePrice(BigInt(updated));
  };

  const handleAprBoost = async (apr: number) => {
    await actions.setAprBps(apr);
  };

  return (
    <div className="god-panel">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 600 }}>Demo controls (backstage)</span>
        <button className="secondary" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
          <section>
            <strong>Presets</strong>
            <div className="badge-row" style={{ marginTop: 8 }}>
              <button className="secondary" onClick={() => useSnapshot("low")}>
                Low coverage preset
              </button>
              <button className="secondary" onClick={() => useSnapshot("high")}>
                High coverage preset
              </button>
              {snapshotMode && (
                <>
                  <button onClick={advanceSnapshot}>Next snapshot frame</button>
                  <button className="secondary" onClick={exitSnapshot}>
                    Exit snapshot
                  </button>
                </>
              )}
            </div>
          </section>
          <section>
            <strong>Live controls</strong>
            <div className="badge-row" style={{ marginTop: 8 }}>
              <button className="secondary" onClick={() => handleNudge(0.005)}>
                Price +0.5%
              </button>
              <button className="secondary" onClick={() => handleNudge(-0.005)}>
                Price -0.5%
              </button>
              <button className="secondary" onClick={() => actions.openPosition(true, DEMO_NOTIONAL)}>
                Demo long +$50k
              </button>
              <button className="secondary" onClick={() => actions.openPosition(false, DEMO_NOTIONAL)}>
                Demo short +$50k
              </button>
              <button className="secondary" onClick={() => actions.deposit(DEMO_AUM_BOOST)}>
                AUM +$1M
              </button>
              <button className="secondary" onClick={() => handleAprBoost(3500)}>
                APR boost 35%
              </button>
            </div>
          </section>
          <section>
            <strong>Meter</strong>
            <div className="badge-row" style={{ marginTop: 8 }}>
              <button className="secondary" onClick={toggleFreeze}>
                {freezeMeter ? "Unfreeze meter" : "Freeze meter"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
