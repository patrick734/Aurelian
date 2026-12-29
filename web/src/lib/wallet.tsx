"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createWalletClient, custom, getAddress, numberToHex, type Address, type EIP1193Provider, type WalletClient } from "viem";
import { ink } from "./chain";
import { CHAIN_ID, EXPLORER_URL, RPC_URL } from "./config";

/** Browser wallets announce themselves through EIP-6963; window.ethereum is the fallback. */
type Announced = { info: { uuid: string; name: string; icon: string; rdns: string }; provider: EIP1193Provider };

type Wallet = {
  address: Address | null;
  chainOk: boolean;
  wallets: Announced[];
  connecting: boolean;
  error: string | null;
  connect: (w?: Announced) => Promise<void>;
  disconnect: () => void;
  client: () => Promise<WalletClient>;
};

const Ctx = createContext<Wallet | null>(null);
const LAST = "aurelian.wallet";

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<Announced[]>([]);
  const [provider, setProvider] = useState<EIP1193Provider | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const seen = new Map<string, Announced>();
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent<Announced>).detail;
      if (d?.info?.uuid && !seen.has(d.info.uuid)) {
        seen.set(d.info.uuid, d);
        setWallets([...seen.values()]);
      }
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
  }, []);

  const attach = useCallback(async (p: EIP1193Provider, ask: boolean) => {
    const accounts = (await p.request({ method: ask ? "eth_requestAccounts" : "eth_accounts" })) as string[];
    if (!accounts.length) return false;
    setProvider(p);
    setAddress(getAddress(accounts[0]));
    setChainId(Number(await p.request({ method: "eth_chainId" })));
    return true;
  }, []);

  // reconnect silently to the wallet used last time
  useEffect(() => {
    const last = localStorage.getItem(LAST);
    if (!last) return;
    const w = wallets.find((x) => x.info.rdns === last);
    const p = w?.provider ?? (last === "injected" ? (window as { ethereum?: EIP1193Provider }).ethereum : undefined);
    if (p && !provider) attach(p, false).catch(() => {});
  }, [wallets, provider, attach]);

  useEffect(() => {
    if (!provider) return;
    const onAccounts = (a: string[]) => setAddress(a.length ? getAddress(a[0]) : null);
    const onChain = (c: string) => setChainId(Number(c));
    provider.on?.("accountsChanged", onAccounts as never);
    provider.on?.("chainChanged", onChain as never);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts as never);
      provider.removeListener?.("chainChanged", onChain as never);
    };
  }, [provider]);

  const connect = useCallback(
    async (w?: Announced) => {
      setError(null);
      setConnecting(true);
      try {
        const p = w?.provider ?? wallets[0]?.provider ?? (window as { ethereum?: EIP1193Provider }).ethereum;
        if (!p) throw new Error("No browser wallet found. Install one (for example Kraken Wallet or MetaMask) and reload.");
        if (await attach(p, true)) localStorage.setItem(LAST, w?.info.rdns ?? wallets[0]?.info.rdns ?? "injected");
      } catch (e) {
        setError((e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message ?? "Couldn't connect");
      } finally {
        setConnecting(false);
      }
    },
    [wallets, attach],
  );

  const disconnect = useCallback(() => {
    localStorage.removeItem(LAST);
    setProvider(null);
    setAddress(null);
  }, []);

  const client = useCallback(async () => {
    if (!provider || !address) throw new Error("Connect a wallet first");
    const id = Number(await provider.request({ method: "eth_chainId" }));
    if (id !== CHAIN_ID) {
      try {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: numberToHex(CHAIN_ID) }] });
      } catch {
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [{ chainId: numberToHex(CHAIN_ID), chainName: "Ink", nativeCurrency: ink.nativeCurrency, rpcUrls: [RPC_URL], blockExplorerUrls: [EXPLORER_URL] }],
        });
      }
    }
    return createWalletClient({ account: address, chain: ink, transport: custom(provider) });
  }, [provider, address]);

  const value = useMemo<Wallet>(
    () => ({ address, chainOk: chainId === CHAIN_ID, wallets, connecting, error, connect, disconnect, client }),
    [address, chainId, wallets, connecting, error, connect, disconnect, client],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet(): Wallet {
  const w = useContext(Ctx);
  if (!w) throw new Error("useWallet outside WalletProvider");
  return w;
}
