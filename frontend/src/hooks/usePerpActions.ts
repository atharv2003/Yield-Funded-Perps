import { useCallback, useState } from "react";
import { useWriteContract } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { CONTRACTS } from "@/lib/contracts";
import { yieldFundedPerpAbi } from "@/lib/abis/yieldFundedPerp";
import { liquidUsdAbi } from "@/lib/abis/liquidUsd";
import { indexPriceOracleAbi } from "@/lib/abis/indexPriceOracle";
import { wagmiConfig } from "@/lib/web3";

const MAX_UINT256 = (1n << 256n) - 1n;

type Action =
  | "deposit"
  | "withdraw"
  | "openLong"
  | "openShort"
  | "close"
  | "settle"
  | "approve"
  | "faucet"
  | "setPrice"
  | "setApr";

export function usePerpActions(onSettled?: () => void) {
  const [pendingAction, setPendingAction] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { writeContractAsync } = useWriteContract();

  const execute = useCallback(
    async (action: Action, config: Parameters<typeof writeContractAsync>[0]) => {
      try {
        setError(null);
        setPendingAction(action);
        const hash = await writeContractAsync(config);
        await waitForTransactionReceipt(wagmiConfig, { hash });
        onSettled?.();
      } catch (err) {
        setError((err as Error).message);
        throw err;
      } finally {
        setPendingAction(null);
      }
    },
    [writeContractAsync, onSettled],
  );

  const deposit = useCallback(
    (amount: bigint) => {
      if (!CONTRACTS.PERP) throw new Error("Missing contract");
      return execute("deposit", {
        address: CONTRACTS.PERP as `0x${string}`,
        abi: yieldFundedPerpAbi,
        functionName: "deposit",
        args: [amount],
      });
    },
    [execute],
  );

  const withdraw = useCallback(
    (amount: bigint) => {
      if (!CONTRACTS.PERP) throw new Error("Missing contract");
      return execute("withdraw", {
        address: CONTRACTS.PERP as `0x${string}`,
        abi: yieldFundedPerpAbi,
        functionName: "withdraw",
        args: [amount],
      });
    },
    [execute],
  );

  const openPosition = useCallback(
    (isLong: boolean, sizeUsd: bigint) => {
      if (!CONTRACTS.PERP) throw new Error("Missing contract");
      return execute(isLong ? "openLong" : "openShort", {
        address: CONTRACTS.PERP as `0x${string}`,
        abi: yieldFundedPerpAbi,
        functionName: "openPosition",
        args: [isLong, sizeUsd],
      });
    },
    [execute],
  );

  const closePosition = useCallback(
    (sizeUsd: bigint) => {
      if (!CONTRACTS.PERP) throw new Error("Missing contract");
      return execute("close", {
        address: CONTRACTS.PERP as `0x${string}`,
        abi: yieldFundedPerpAbi,
        functionName: "closePosition",
        args: [sizeUsd],
      });
    },
    [execute],
  );

  const settle = useCallback(() => {
    if (!CONTRACTS.PERP) throw new Error("Missing contract");
    return execute("settle", {
      address: CONTRACTS.PERP as `0x${string}`,
      abi: yieldFundedPerpAbi,
      functionName: "settleFunding",
      args: [],
    });
  }, [execute]);

  const approveLusd = useCallback(
    (spender: `0x${string}`, amount: bigint) => {
      if (!CONTRACTS.LUSD) throw new Error("Missing token");
      return execute("approve", {
        address: CONTRACTS.LUSD as `0x${string}`,
        abi: liquidUsdAbi,
        functionName: "approve",
        args: [spender, amount],
      });
    },
    [execute],
  );

  const faucetMint = useCallback(() => {
    if (!CONTRACTS.LUSD) throw new Error("Missing token");
    return execute("faucet", {
      address: CONTRACTS.LUSD as `0x${string}`,
      abi: liquidUsdAbi,
      functionName: "mintFaucet",
      args: [],
    });
  }, [execute]);

  const setOraclePrice = useCallback((price: bigint) => {
    if (!CONTRACTS.ORACLE) throw new Error("Missing oracle");
    return execute("setPrice", {
      address: CONTRACTS.ORACLE as `0x${string}`,
      abi: indexPriceOracleAbi,
      functionName: "setPrice",
      args: [price],
    });
  }, [execute]);

  const setAprBps = useCallback(
    (aprBps: number) => {
      if (!CONTRACTS.PERP) throw new Error("Missing contract");
      return execute("setApr", {
        address: CONTRACTS.PERP as `0x${string}`,
        abi: yieldFundedPerpAbi,
        functionName: "setAprBps",
        args: [aprBps],
      });
    },
    [execute],
  );

  return {
    pendingAction,
    error,
    deposit,
    withdraw,
    openPosition,
    closePosition,
    settle,
    approveLusd,
    faucetMint,
    setOraclePrice,
    setAprBps,
  };
}
