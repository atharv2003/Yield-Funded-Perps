import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia } from "wagmi/chains";
import { http } from "wagmi";
import { createPublicClient, http as viemHttp } from "viem";

const FALLBACK_PROJECT_ID = "demo-yfp";

const chainIdFromEnv = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? sepolia.id);
const supportedChains = [sepolia];
export const targetChain = supportedChains.find((c) => c.id === chainIdFromEnv) ?? sepolia;

const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL ?? targetChain.rpcUrls.default.http[0];

export const wagmiConfig = getDefaultConfig({
  appName: "Yield-Funded Perps",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID ?? FALLBACK_PROJECT_ID,
  chains: [targetChain],
  transports: {
    [targetChain.id]: http(rpcUrl),
  },
  ssr: true,
});

export const chains = [targetChain];

export const publicClient = createPublicClient({
  chain: targetChain,
  transport: viemHttp(rpcUrl),
});
