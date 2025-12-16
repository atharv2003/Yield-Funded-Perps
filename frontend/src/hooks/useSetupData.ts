import useSWR from "swr";
import { useAccount } from "wagmi";
import { publicClient } from "@/lib/web3";
import { CONTRACTS } from "@/lib/contracts";
import { liquidUsdAbi } from "@/lib/abis/liquidUsd";
import { indexPriceOracleAbi } from "@/lib/abis/indexPriceOracle";

type FaucetState = {
  balance: bigint;
  lastMintTimestamp: bigint;
  cooldown: bigint;
};

type OracleState = {
  price: bigint;
  lastUpdated: number;
  owner: `0x${string}`;
};

async function fetchFaucetState(address: `0x${string}` | undefined): Promise<FaucetState> {
  if (!address || !CONTRACTS.LUSD) throw new Error("wallet missing");
  const [balance, lastMintTimestamp, cooldown] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.LUSD as `0x${string}`,
      abi: liquidUsdAbi,
      functionName: "balanceOf",
      args: [address],
    }),
    publicClient.readContract({
      address: CONTRACTS.LUSD as `0x${string}`,
      abi: liquidUsdAbi,
      functionName: "lastMintTimestamp",
      args: [address],
    }),
    publicClient.readContract({
      address: CONTRACTS.LUSD as `0x${string}`,
      abi: liquidUsdAbi,
      functionName: "faucetCooldown",
    }),
  ]);
  return {
    balance: balance as bigint,
    lastMintTimestamp: lastMintTimestamp as bigint,
    cooldown: cooldown as bigint,
  };
}

async function fetchOracleState(): Promise<OracleState> {
  if (!CONTRACTS.ORACLE) throw new Error("oracle missing");
  const [price, lastUpdated, owner] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "latestAnswer",
    }),
    publicClient.readContract({
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "latestTimestamp",
    }),
    publicClient.readContract({
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "owner",
    }),
  ]);
  return {
    price: price as bigint,
    lastUpdated: Number(lastUpdated),
    owner: owner as `0x${string}`,
  };
}

export function useSetupData() {
  const { address } = useAccount();
  const faucet = useSWR(address ? ["faucet", address] : null, () => fetchFaucetState(address as `0x${string}`), {
    refreshInterval: 5_000,
  });
  const oracle = useSWR("oracle-state", fetchOracleState, { refreshInterval: 5_000 });

  return {
    faucet,
    oracle,
  };
}
