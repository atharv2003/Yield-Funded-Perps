# Yield-Funded Perps UI

Next.js + Wagmi dashboard that surfaces every number needed for the Yield-Funded Perps demo:

- Trade page: market stats, Funding Coverage Meter, position card, manual/auto settlement, analytics, AI-style explainer, and backstage demo controls.
- Setup page: LiquidUSD faucet (cooldown aware) and owner-only oracle controller.
- Hooks (`useMarketData`, `usePositionData`, `usePerpActions`, `useSetupData`) centralize contract reads/writes with SWR polling every ~3 seconds.

## Getting started

```bash
cd frontend
cp .env.example .env        # fill addresses + RPC + WalletConnect project id
npm install
npm run dev
```

Visit `http://localhost:3000` for the trading dashboard and `http://localhost:3000/setup` for internal utilities.

## Environment variables

| key | description |
| --- | --- |
| `NEXT_PUBLIC_LUSD_ADDRESS` | LiquidUSD (demo) token |
| `NEXT_PUBLIC_ORACLE_ADDRESS` | Index price oracle |
| `NEXT_PUBLIC_PERP_ADDRESS` | `YieldFundedPerp` market |
| `NEXT_PUBLIC_ORACLE_DECIMALS` | Oracle decimals (8) |
| `NEXT_PUBLIC_LUSD_APR` | Display APR % (e.g., 10) |
| `NEXT_PUBLIC_FUNDING_INTERVAL` | Funding cadence seconds |
| `NEXT_PUBLIC_CHAIN_ID` | Target chain (e.g., 11155111 for Sepolia) |
| `NEXT_PUBLIC_RPC_URL` | HTTPS RPC endpoint for viem/wagmi |
| `NEXT_PUBLIC_WC_PROJECT_ID` | WalletConnect project id for RainbowKit |

## Key components & reliability features

- `src/hooks/*`: polling hooks plus snapshot playback + freeze support via `src/store/demoStore.ts`.
- `src/lib/calculations.ts`: deterministic math (funding preview, user funding, liquidation price) mirrors the Solidity logic.
- `src/lib/snapshots.ts`: low/high coverage presets for instant “meter dance” moments or offline rehearsals.
- `src/components/panels/DemoControlsPanel.tsx`: backstage “God Panel” (snapshot presets, price nudges, demo whales, APR boost, AUM fudge, freeze toggle).
- `src/components/shared/InfoTooltip.tsx`: show-the-math overlays on every computed number.

## Demo flow

1. Faucet → deposit $5k margin.
2. Open $15k long at ~3× leverage.
3. Click **Settle now** (first coverage reading, typically ~20%).
4. From another wallet (or snapshot preset B), open a large short, settle again (coverage jumps to 70–100%).
5. Show “You paid $X instead of $Y” on the position card + AI narrates the same numbers.
6. Close, withdraw, and highlight “LiquidUSD yield ate your funding”.

### Snapshot / reliability plan

- Toggle snapshot playback (low/high coverage) from the Demo Controls panel whenever RPC/oracle fail.
- Error banner offers single-click recovery: retry live RPC or switch to snapshot mode.
- Freeze the meter to explain a frame, then unfreeze and resume normal settlement cadence.

Everything (funding requirement, yield, coverage, FR/hour) comes from a single polling snapshot, so the UI, smart contract events, and the AI copy never diverge.
