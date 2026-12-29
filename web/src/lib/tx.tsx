"use client";

import { useCallback, useState } from "react";
import type { Hash, WalletClient } from "viem";
import { client as reader } from "./chain";
import { useData } from "./data";
import { useWallet } from "./wallet";

export type TxState = { status: "idle" | "wallet" | "pending" | "done" | "error"; label?: string; hash?: Hash; message?: string };

/** Runs one or more wallet transactions in order, waiting for each, then refreshes the data. */
export function useTx() {
  const { client } = useWallet();
  const { refresh } = useData();
  const [state, setState] = useState<TxState>({ status: "idle" });

  const run = useCallback(
    async (steps: { label: string; send: (w: WalletClient) => Promise<Hash> }[]) => {
      try {
        const w = await client();
        let hash: Hash | undefined;
        for (const s of steps) {
          setState({ status: "wallet", label: s.label });
          hash = await s.send(w);
          setState({ status: "pending", label: s.label, hash });
          const r = await reader.waitForTransactionReceipt({ hash });
          if (r.status !== "success") throw new Error(`${s.label} failed on-chain`);
        }
        setState({ status: "done", hash });
        await refresh();
        return true;
      } catch (e) {
        const msg = (e as { shortMessage?: string }).shortMessage ?? (e as Error).message ?? "Transaction failed";
        setState({ status: "error", message: /reject|denied/i.test(msg) ? "Cancelled in your wallet." : msg });
        return false;
      }
    },
    [client, refresh],
  );

  return { state, run, reset: () => setState({ status: "idle" }) };
}
