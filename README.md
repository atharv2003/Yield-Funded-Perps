# Yield-Funded Perps

LiquidUSD yield offsets perpetual funding fees in real time. This repo ships the on-chain primitives, a single-market yield-funded perp engine, and a polished demo UI with backstage controls and reliability tooling.

## Contents
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Environment](#environment)
- [Contracts](#contracts)
- [Deployment](#deployment)
- [Testing](#testing)
- [Frontend](#frontend)
- [Demo runbook](#demo-runbook)
- [Troubleshooting](#troubleshooting)

## Architecture
- **LiquidUSD (demo)**: ERC20 with 1,000-token faucet, owner mint helper, adjustable cooldown.
- **IndexPriceOracle**: Owner-updatable single price (8 decimals) with freshness timestamp.
- **YieldFundedPerp**: Single-market perp using LiquidUSD margin; imbalance-based funding, interval settlement, simulated yield via `mintTo`, risk guards (leverage/maintenance caps, max OI, imbalance cap, oracle staleness), pause + fee recipient.
- **Frontend**: Next.js 14 + Wagmi/RainbowKit + SWR + Recharts; snapshot playback for rehearsals/offline, error recovery banner, deterministic explainer, and backstage demo controls.

## Quick start
```bash
# Install all deps (root)
npm install

# Configure env (Hardhat)
cp .env.example .env   # fill RPC + PRIVATE_KEY

# Compile and test contracts
npm run build
npm test

# Frontend
cd frontend
cp .env.example .env   # fill addresses, RPC, WC project id, chain id
npm install
npm run dev            # http://localhost:3000
```

## Environment
Root `.env` (Hardhat):
- `SEPOLIA_RPC_URL` – HTTPS RPC endpoint.
- `PRIVATE_KEY` – burner key for deploy/tests.
- Optional overrides: `LUSD_INITIAL_SUPPLY`, `LUSD_FAUCET_COOLDOWN`, `ORACLE_INITIAL_PRICE`.

Frontend `.env`:
- `NEXT_PUBLIC_LUSD_ADDRESS`, `NEXT_PUBLIC_ORACLE_ADDRESS`, `NEXT_PUBLIC_PERP_ADDRESS`
- `NEXT_PUBLIC_ORACLE_DECIMALS` (8)
- `NEXT_PUBLIC_LUSD_APR` (display APR %)
- `NEXT_PUBLIC_FUNDING_INTERVAL` (seconds)
- `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_RPC_URL`
- `NEXT_PUBLIC_WC_PROJECT_ID`

## Contracts
- `contracts/LiquidUSD.sol`
  - Faucet `mintFaucet()` mints 1,000 LUSDd per address per cooldown; emits `FaucetMint`.
  - Owner helpers: `mintTo`, `setFaucetCooldown`.
- `contracts/IndexPriceOracle.sol`
  - Stores single price with 8 decimals; `latestAnswer`, `latestTimestamp`; owner-only `setPrice` emits `PriceUpdated`.
- `contracts/YieldFundedPerp.sol`
  - Deposits/withdrawals, open/close with flips, `settleFunding()` (keeper-less, interval gated), `liquidate()`.
  - Funding math: FR/hour = `min(FR_max, k * |OI_diff| / (OI_long + OI_short + 1))`; interval scales by elapsed seconds. Yield accrues as `aumUsd * APR * dt / (BPS * YEAR_SECONDS)`. Coverage = `min(1, yield / fundingNeed)`; light side credited, heavy side pays uncovered remainder.
  - Risk: leverage cap, maintenance margin, max OI, max imbalance, oracle staleness, pause guard, liquidation penalty to protocol fees.
  - Telemetry: last funding need/used/yield, coverage %, FR/hour and per-interval, elapsed seconds, cumulative funding indices.
  - Requires LiquidUSD ownership transfer so the perp can `mintTo(address(this), amount)` for simulated yield.
- Interfaces: `contracts/interfaces/ILiquidUSDLike.sol`, `IIndexPriceOracle.sol`.

## Deployment
Deploy primitives (token + oracle):
```bash
npx hardhat run scripts/deployPrimitives.ts --network sepolia
```
Copy the logged addresses into:
- `.env` (root) and `frontend/.env`
- `docs/deployments/step1.md` (single source of truth)

Perp deployment: use your own script/ignition or manual `hardhat console`, then transfer LiquidUSD ownership to the deployed perp.

## Testing
- Contract unit tests: `npm test` (Hardhat + chai). Covers faucet cooldown, oracle permissions, perp deposits/open/settle/liquidate.
- Compile: `npm run build`.
- Lint (Hardhat check): `npm run lint` if configured.

## Frontend
- Tech: Next.js 14 App Router, Wagmi/RainbowKit, SWR, Recharts, Zustand.
- Pages:
  - `/` Trade page: market status, coverage meter, position card, actions panel (deposit/withdraw/open/close/approve), analytics, AI-style explainer, risk ribbon, settle + auto-settle.
  - `/setup` Utilities: faucet mint, owner-only oracle price nudge.
- Reliability & storytelling:
  - Snapshot playback (low/high coverage presets) with freeze toggle for rehearsals.
  - Error banner offers retry or switch to snapshot mode.
  - Deterministic explainer mirrors on-screen numbers when external AI unavailable.
  - Backstage controls: price nudges, demo whale trades, APR boost, AUM fudge, snapshot advance.
- Math helpers in `frontend/src/lib/calculations.ts` mirror Solidity for funding and liquidation previews.

## Demo runbook
1) Faucet mint LUSDd.  
2) Deposit around $5k margin.  
3) Open ~$15k long (about 3x).  
4) Settle once (low coverage moment).  
5) From another wallet (or snapshot preset), open a large opposite trade.  
6) Settle again (coverage jumps); highlight that yield covered funding.  
7) Show user savings in Analytics; narrate via the explainer panel.  
8) Close and withdraw.

## Troubleshooting
- **Settle reverts**: ensure `intervalSeconds` elapsed; check `oracleStaleThreshold` and push a fresh price.
- **Mint failed in settlement**: LiquidUSD ownership not transferred to the perp; transfer ownership and retry.
- **UI shows snapshot mode**: RPC/oracle read failed; fix backend or exit snapshot via demo controls.
- **Approvals**: run “Approve LUSD” before deposits/trades if allowance is zero.
- **Chain mismatch**: verify `NEXT_PUBLIC_CHAIN_ID` matches wallet network.
