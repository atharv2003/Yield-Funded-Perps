import useSWR from "swr";
import { useAccount } from "wagmi";
import { publicClient } from "@/lib/web3";
import { PositionSnapshot } from "@/types";
import { yieldFundedPerpAbi } from "@/lib/abis/yieldFundedPerp";
import { CONTRACTS } from "@/lib/contracts";

async function fetchPosition(address: `0x${string}`): Promise<PositionSnapshot> {
  if (!CONTRACTS.PERP) {
    throw new Error("Perp address missing");
  }

  const view = await publicClient.readContract({
    address: CONTRACTS.PERP as `0x${string}`,
    abi: yieldFundedPerpAbi,
    functionName: "getPositionView",
    args: [address],
  });

  const [isLong, sizeUsd, entryPrice, marginUsd, fundingAccruedUsd, pendingFundingUsd, unrealizedPnlUsd, equityUsd, leverageX1e4] =
    view as unknown as [
      boolean,
      bigint,
      bigint,
      bigint,
      bigint,
      bigint,
      bigint,
      bigint,
      bigint
    ];

  const hasPosition = sizeUsd > 0n;

  return {
    hasPosition,
    isLong,
    sizeUsd,
    entryPrice,
    marginUsd,
    fundingAccruedUsd,
    pendingFundingUsd,
    unrealizedPnlUsd,
    equityUsd,
    leverageX1e4,
  };
}

export function usePositionData() {
  const { address } = useAccount();

  const swr = useSWR(address ? ["position", address] : null, () => fetchPosition(address as `0x${string}`), {
    refreshInterval: 4_000,
  });

  return swr;
}
