import { ResponsiveContainer, LineChart, Line, Tooltip, YAxis } from "recharts";
import { MarketSnapshot, FundingPreview } from "@/types";
import { formatUsd, formatPercentFromBps } from "@/lib/format";
import { useDemoStore } from "@/store/demoStore";

type Props = {
  snapshot?: MarketSnapshot;
  preview: FundingPreview;
};

export function AnalyticsPanel({ snapshot, preview }: Props) {
  const history = snapshot?.coverageHistory ?? [];
  const stats = useDemoStore((state) => state.coverageStats);
  const data = history.map((item) => ({
    name: new Date(item.timestamp * 1000).toLocaleTimeString(),
    coverage: item.coveragePct,
    imbalance: Number(item.oiLong - item.oiShort) / 1e18,
  }));

  const averageCoverage = stats.samples > 0 ? (stats.sum / stats.samples).toFixed(1) : "-";

  return (
    <div className="card">
      <h3>Telemetry</h3>
      {history.length > 1 ? (
        <div style={{ height: 180 }}>
          <ResponsiveContainer>
            <LineChart data={data}>
              <Line type="monotone" dataKey="coverage" stroke="#2bd0d0" strokeWidth={2} dot={false} />
              <YAxis domain={[0, 100]} hide />
              <Tooltip formatter={(value) => `${value}%`} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="muted">Run a few settlements to populate coverage history.</p>
      )}
      <div className="divider" />
      <table className="table">
        <tbody>
          <tr>
            <td>Coverage min / max / avg</td>
            <td style={{ textAlign: "right" }}>
              {(stats.min ?? "-") + "%"} / {(stats.max ?? "-") + "%"} / {averageCoverage}%
            </td>
          </tr>
          <tr>
            <td>Total yield used</td>
            <td style={{ textAlign: "right" }}>{formatUsd(stats.yieldTotal)}</td>
          </tr>
          <tr>
            <td>User savings (yield applied)</td>
            <td style={{ textAlign: "right" }}>{formatUsd(stats.savingsTotal)}</td>
          </tr>
          <tr>
            <td>Avg settle latency</td>
            <td style={{ textAlign: "right" }}>{stats.samples > 0 ? `${stats.latencyAvg.toFixed(1)}s` : "-"}</td>
          </tr>
          <tr>
            <td>Last funding need</td>
            <td style={{ textAlign: "right" }}>{formatUsd(snapshot?.lastFundingNeedUsd ?? 0n)}</td>
          </tr>
          <tr>
            <td>Yield used</td>
            <td style={{ textAlign: "right" }}>{formatUsd(snapshot?.lastYieldUsedUsd ?? 0n)}</td>
          </tr>
          <tr>
            <td>FR per hour</td>
            <td style={{ textAlign: "right" }}>{formatPercentFromBps(snapshot?.lastFrPerHourBps ?? preview.frHourBps)}</td>
          </tr>
          <tr>
            <td>FR per interval</td>
            <td style={{ textAlign: "right" }}>{formatPercentFromBps(snapshot?.lastFrPerIntervalBps ?? preview.frIntervalBps)}</td>
          </tr>
          <tr>
            <td>Yield reserve (unused)</td>
            <td style={{ textAlign: "right" }}>{formatUsd(snapshot?.yieldReserveUsd ?? 0n)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
