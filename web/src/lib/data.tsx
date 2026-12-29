"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { DEPLOYED } from "./config";
import { loadPosition, loadProtocol, type Position, type Protocol } from "./protocol";
import { useWallet } from "./wallet";

type Data = {
  protocol: Protocol | null;
  position: Position | null;
  error: string | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Data | null>(null);
const EVERY = 20_000;

/** Reads Aurelian from Ink every 20 seconds, plus the connected wallet's position. */
export function DataProvider({ children }: { children: ReactNode }) {
  const { address } = useWallet();
  const [protocol, setProtocol] = useState<Protocol | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const again = useRef(false);
  const latest = useRef<() => Promise<void>>(async () => {});

  const refresh = useCallback(async () => {
    if (!DEPLOYED) return;
    if (busy.current) {
      again.current = true; // e.g. a wallet connected mid-read: read once more when this one ends
      return;
    }
    busy.current = true;
    try {
      const p = await loadProtocol();
      setProtocol(p);
      setPosition(address ? await loadPosition(address, p) : null);
      setError(null);
    } catch (e) {
      setError((e as { shortMessage?: string }).shortMessage ?? (e as Error).message);
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        latest.current();
      }
    }
  }, [address]);
  latest.current = refresh;

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, EVERY);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    if (!address) setPosition(null);
  }, [address]);

  return <Ctx.Provider value={{ protocol, position, error, refresh }}>{children}</Ctx.Provider>;
}

export function useData(): Data {
  const d = useContext(Ctx);
  if (!d) throw new Error("useData outside DataProvider");
  return d;
}

/** Seconds since epoch, updated every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
