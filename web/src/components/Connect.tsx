"use client";

import { useEffect, useRef, useState } from "react";
import { short } from "@/lib/format";
import { useWallet } from "@/lib/wallet";
import { Icon } from "./Icon";

/** Connect button; with several wallets installed it lets the visitor pick one. */
export function Connect({ variant = "accent" }: { variant?: "accent" | "line" | "ghost" }) {
  const { address, wallets, connect, disconnect, connecting, error, chainOk } = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const cls = variant === "accent" ? "btn btn-accent" : variant === "line" ? "btn btn-line" : "btn btn-ghost";

  if (address)
    return (
      <div className="relative" ref={ref}>
        <button className="btn btn-ghost !px-4" onClick={() => setOpen((o) => !o)}>
          <Icon name="wallet" size={16} className="text-accent" />
          <span className="num">{short(address)}</span>
          {!chainOk && <span className="text-[0.7rem] text-down">wrong network</span>}
          <Icon name="down" size={14} />
        </button>
        {open && (
          <div className="panel absolute right-0 z-50 mt-2 w-48 p-1.5">
            <button className="w-full rounded-md px-3 py-2 text-left text-sm text-soft hover:bg-white/5" onClick={() => (disconnect(), setOpen(false))}>
              Disconnect
            </button>
          </div>
        )}
      </div>
    );

  return (
    <div className="relative" ref={ref}>
      <button className={cls} disabled={connecting} onClick={() => (wallets.length > 1 ? setOpen((o) => !o) : connect())}>
        {connecting ? "Connecting…" : "Connect wallet"} <Icon name="wallet" size={16} />
      </button>
      {open && wallets.length > 1 && (
        <div className="panel absolute right-0 z-50 mt-2 w-60 p-1.5">
          {wallets.map((w) => (
            <button key={w.info.uuid} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-white/5" onClick={() => (setOpen(false), connect(w))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.info.icon} alt="" className="h-6 w-6 rounded" />
              {w.info.name}
            </button>
          ))}
        </div>
      )}
      {error && <p className="absolute right-0 mt-2 w-64 text-right text-xs text-down">{error}</p>}
    </div>
  );
}
