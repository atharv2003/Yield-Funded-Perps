# Step 1 - Primitives Deployment Log

Fill this file immediately after deploying the LiquidUSD demo token and the Index Price Oracle. Keeping a single source of truth avoids mismatched addresses across the contracts and frontend.

| Field | Value |
| --- | --- |
| Network | `<sepolia/anvil/etc>` |
| RPC URL | `<https://...>` |
| Deployment date | `<UTC timestamp>` |
| Deployer address | `<0x...>` |
| LiquidUSD address | `<0x...>` |
| LiquidUSD decimals | 18 |
| Faucet amount | 1,000 LUSDd |
| Faucet cooldown | `<e.g., 60s>` |
| Oracle address | `<0x...>` |
| Oracle decimals | 8 |
| Oracle initial price | `<e.g., 3500 * 10^8>` |
| Oracle owner | `<0x...>` |

## Recording steps

1. Run `npx hardhat run scripts/deployPrimitives.ts --network <network>`.
2. Copy the logged addresses into this table.
3. Update `.env` (and the frontend `.env` as needed) with the same values.
4. Commit this file so the entire team can reference the latest deployment.

> Tip: capture Etherscan (or local explorer) links for the faucet and price-update events so you can point to them in the demo.
