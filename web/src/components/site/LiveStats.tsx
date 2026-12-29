"use client";

import { CountUp, Skeleton } from "../Motion";
import { useData, useNow } from "@/lib/data";
import { owned, portfolioValue, trailingYield } from "@/lib/metrics";
import { pct, usdCompact } from "@/lib/format";
import { DEPLOYED } from "@/lib/config";

/** The hero's stat strip, read live from Ink. Shows a dash until there is something real to show. */
export function LiveStats() {
  const { protocol: p } = useData();
  const now = useNow(60_000);
  const loading = DEPLOYED && !p;
  const props = p ? owned(p.properties).length : null;
  const value = p ? portfolioValue(p) : null;
  const yld = p ? trailingYield(p, now) : null;

  const cell = (label: string, sub: string, node: React.ReactNode) => (
    <div className="border-edge px-0 py-6 md:border-l md:px-10">
      <div className="label">{label}</div>
      <div className="serif mt-2 text-4xl text-text">{loading ? <Skeleton className="h-9 w-24" /> : node}</div>
      <div className="mt-1 text-sm text-mute">{sub}</div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-x-6 md:grid-cols-[1fr_1fr_1fr_1fr]">
      <div className="flex items-center gap-3 py-6 text-[0.8rem] tracking-[0.16em] text-soft uppercase">
        Built on <span className="serif text-2xl tracking-normal text-accent-2 normal-case">/ Ink</span>
      </div>
      {cell("Properties", props ? "Owned by the fund" : "First property coming soon", props ? <CountUp value={props} format={(n) => String(Math.round(n))} /> : "—")}
      {cell("Portfolio value", "Latest published valuation", value ? <CountUp value={value} format={usdCompact} /> : "—")}
      {cell("Net rental yield", "Trailing, annualised", yld != null ? <CountUp value={yld * 100} format={(n) => pct(n)} /> : "—")}
    </div>
  );
}
