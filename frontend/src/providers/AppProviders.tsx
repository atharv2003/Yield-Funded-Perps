"use client";

import { ReactNode, useMemo, useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RainbowKitProvider, lightTheme } from "@rainbow-me/rainbowkit";
import { SWRConfig } from "swr";
import { chains, wagmiConfig } from "@/lib/web3";

type Props = {
  children: ReactNode;
};

export function AppProviders({ children }: Props) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          initialChain={chains[0]}
          modalSize="compact"
          theme={lightTheme({
            accentColor: "#2bd0d0",
            accentColorForeground: "#041017",
            borderRadius: "large",
            fontStack: "rounded",
          })}
        >
          <SWRConfig
            value={{
              dedupingInterval: 2_000,
              revalidateOnFocus: false,
              revalidateOnReconnect: true,
            }}
          >
            {children}
          </SWRConfig>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
