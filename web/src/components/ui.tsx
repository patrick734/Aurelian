"use client";

import type { ReactNode } from "react";
import { explorerTx, ipfs } from "@/lib/config";
import type { TxState } from "@/lib/tx";
import { Icon, RingIcon } from "./Icon";
import { Sparkline } from "./Charts";
import { Skeleton } from "./Motion";

/** KPI card after the mockups: label, accent icon, big accent figure, a change line and an optional trend or visual. */
export function Stat({
  label,
  icon,
  value,
  sub,
  loading,
  spark,
  side,
}: {
  label: string;
  icon: string;
  value: ReactNode;
  sub?: ReactNode;
  loading?: boolean;
  spark?: number[];
  side?: ReactNode;
}) {
  return (
    <div className="panel flex min-h-[172px] flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[0.8rem] font-semibold tracking-[0.06em] uppercase">{label}</div>
        {!side && <RingIcon name={icon} size={40} />}
      </div>
      <div className="flex flex-1 items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="num mt-3 text-[2.1rem] leading-none font-medium text-accent">{loading ? <Skeleton className="h-9 w-32" /> : value}</div>
          {sub && <div className="mt-2.5 text-[0.82rem] text-soft">{sub}</div>}
        </div>
        {side}
      </div>
      {spark && spark.length > 1 && <Sparkline values={spark} className="mt-3 h-10 w-full" />}
    </div>
  );
}

/** "▲ 2.1% vs last report" style change line, green or red. */
export function Delta({ value, suffix }: { value: number | null; suffix: string }) {
  if (value == null || !Number.isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span>
      <span className={up ? "text-up" : "text-down"}>
        {up ? "↑" : "↓"} {Math.abs(value * 100).toFixed(2)}%
      </span>{" "}
      <span className="text-soft">{suffix}</span>
    </span>
  );
}

export function PanelTitle({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-[0.86rem] font-semibold tracking-[0.08em] uppercase">{title}</h2>
        {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** Shown where there is no real data yet. */
export function Empty({ icon = "building", title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <RingIcon name={icon} size={52} />
      <div className="serif mt-5 text-2xl">{title}</div>
      {children && <p className="mt-2 max-w-md text-sm leading-relaxed text-mute">{children}</p>}
    </div>
  );
}

/** Link to a report or document, with a short form of its hash. */
export function DocLink({ uri, hash, label = "Report" }: { uri: string; hash?: string; label?: string }) {
  if (!uri) return <span className="text-mute">—</span>;
  return (
    <a href={ipfs(uri)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-accent hover:text-accent-2" title={hash ? `SHA/keccak: ${hash}` : undefined}>
      {label} <Icon name="external" size={13} />
    </a>
  );
}

export function TxNote({ state }: { state: TxState }) {
  if (state.status === "idle") return null;
  const text =
    state.status === "wallet"
      ? `${state.label}: confirm in your wallet…`
      : state.status === "pending"
        ? `${state.label}: waiting for Ink…`
        : state.status === "done"
          ? "Done."
          : state.message;
  return (
    <p className={`mt-3 text-sm ${state.status === "error" ? "text-down" : state.status === "done" ? "text-up" : "text-soft"}`}>
      {text}{" "}
      {state.hash && (
        <a href={explorerTx(state.hash)} target="_blank" rel="noreferrer" className="text-accent underline-offset-2 hover:underline">
          View
        </a>
      )}
    </p>
  );
}

/** Amount field with a token label and a Max button. */
export function AmountInput({
  value,
  onChange,
  token,
  balance,
  onMax,
}: {
  value: string;
  onChange: (v: string) => void;
  token: string;
  balance?: string;
  onMax?: () => void;
}) {
  return (
    <div>
      <div className="field flex items-center gap-3 px-4 py-3">
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))}
          className="num w-full bg-transparent text-2xl outline-none placeholder:text-mute/60"
        />
        {onMax && (
          <button type="button" onClick={onMax} className="rounded-md border border-edge-2 px-2 py-1 text-xs text-soft hover:border-accent-3">
            Max
          </button>
        )}
        <span className="rounded-lg border border-edge-2 px-3 py-1.5 text-sm font-semibold">{token}</span>
      </div>
      {balance !== undefined && <div className="mt-2 text-xs text-mute">Balance: <span className="num text-accent-2">{balance}</span></div>}
    </div>
  );
}

export function Row({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-mute">{k}</span>
      <span className="num text-right">{v}</span>
    </div>
  );
}
