import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config();

const PRIVATE_KEY = process.env.PRIVATE_KEY ?? "";
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL ?? "";

const sharedAccounts = PRIVATE_KEY !== "" ? [PRIVATE_KEY] : undefined;

const networks: HardhatUserConfig["networks"] = {
  hardhat: {}
};

if (SEPOLIA_RPC_URL) {
  networks.sepolia = {
    url: SEPOLIA_RPC_URL,
    accounts: sharedAccounts,
    chainId: 11155111
  };
}

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.21",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true
    }
  },
  networks,
  mocha: {
    timeout: 40000
  }
};

export default config;
