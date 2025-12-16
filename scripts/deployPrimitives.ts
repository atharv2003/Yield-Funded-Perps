import "dotenv/config";
import { ethers } from "hardhat";

const DEFAULT_INITIAL_SUPPLY = "1000000"; // 1,000,000 tokens
const DEFAULT_COOLDOWN_SECONDS = "60";
const DEFAULT_INITIAL_PRICE = (3_500n * 10n ** 8n).toString();

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying contracts with: ${deployer.address}`);

  const initialSupply = ethers.parseUnits(process.env.LUSD_INITIAL_SUPPLY ?? DEFAULT_INITIAL_SUPPLY, 18);
  const faucetCooldown = BigInt(process.env.LUSD_FAUCET_COOLDOWN ?? DEFAULT_COOLDOWN_SECONDS);
  const initialPrice = BigInt(process.env.ORACLE_INITIAL_PRICE ?? DEFAULT_INITIAL_PRICE);

  const LiquidUSD = await ethers.getContractFactory("LiquidUSD");
  const liquidUsd = await LiquidUSD.deploy(deployer.address, initialSupply, faucetCooldown);
  await liquidUsd.waitForDeployment();

  const IndexPriceOracle = await ethers.getContractFactory("IndexPriceOracle");
  const oracle = await IndexPriceOracle.deploy(initialPrice, deployer.address);
  await oracle.waitForDeployment();

  console.log(`LiquidUSD (demo) deployed to: ${await liquidUsd.getAddress()}`);
  console.log(`IndexPriceOracle deployed to: ${await oracle.getAddress()}`);

  console.log("\nSuggested .env entries:");
  console.log(`NEXT_PUBLIC_LUSD_ADDRESS=${await liquidUsd.getAddress()}`);
  console.log(`NEXT_PUBLIC_ORACLE_ADDRESS=${await oracle.getAddress()}`);
  console.log("NEXT_PUBLIC_ORACLE_DECIMALS=8");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
