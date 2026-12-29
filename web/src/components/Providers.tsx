"use client";

import type { ReactNode } from "react";
import { DataProvider } from "@/lib/data";
import { WalletProvider } from "@/lib/wallet";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WalletProvider>
      <DataProvider>{children}</DataProvider>
    </WalletProvider>
  );
}
