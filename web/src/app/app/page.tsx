"use client";

import Link from "next/link";
import type { WalletClient } from "viem";
import { Bars, Donut, LineChart, donutColor } from "@/components/Charts";
import { Icon, RingIcon } from "@/components/Icon";
import { CountUp, Reveal } from "@/components/Motion";
import { Photo } from "@/components/Photo";
import { PageHead } from "@/components/Shell";
import { Delta, Empty, PanelTitle, Stat, TxNote } from "@/components/ui";
import { aureAbi, fundAbi, stakingAbi } from "@/lib/abi";
import { ADDR } from "@/lib/config";
import { useData, useNow } from "@/lib/data";
import { date, pct, usd, usdCompact } from "@/lib/format";
import { allocation, navChange, occupancy, owned, portfolioValue, propertyYield } from "@/lib/metrics";
import { useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

function Ring({ value }: { value: number }) {
  const C = 2 * Math.PI * 26;
  return (
    <svg viewBox="0 0 64 64" className="h-[76px] w-[76px] shrink-0 -rotate-90" aria-hidden>
      <circle cx="32" cy="32" r="26" fill="none" stroke="#2c2c2f" strokeWidth="9" />
      <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-accent)" strokeWidth="9" strokeDasharray={`${C * value} ${C}`} />
    </svg>
  );
}

export default function Overview() {
  const { protocol: p, position: me } = useData();
  const { address } = useWallet();
  const now = useNow(30_000);
  const { state, run } = useTx();
  const nav = p?.nav?.nav ?? 0;
  const value = p ? portfolioValue(p) : null;
  const props = p ? owned(p.properties) : [];
  const occ = p ? occupancy(p.properties) : null;
  const alloc = p ? allocation(p.properties) : [];
  const dists = p?.distributions ?? [];
  const last = dists.at(-1);
  const prev = dists.at(-2);
  const ranked = [...props].filter((x) => propertyYield(x) != null).sort((a, b) => propertyYield(b)! - propertyYield(a)!);
  const top = ranked[0] ?? props.at(-1);
  const topYield = top ? propertyYield(top) : null;
  const toClaim = me ? me.income + me.earned + me.claimable : 0;
  const ch30 = p ? navChange(p, 30) : null;

  type Activity = { time: number; title: string; detail: string; icon: string };
  const activity: Activity[] = p
    ? [
        ...dists.map((d) => ({ time: d.time, title: "Rent paid", detail: usd(d.amount), icon: "coins" })),
        ...p.navHistory.map((n) => ({ time: n.time, title: "NAV published", detail: `$${n.nav.toFixed(4)}`, icon: "chart" })),
        ...p.properties.map((x) => ({ time: x.listedAt, title: "Property added", detail: x.name, icon: "building" })),
      ]
        .reverse()
        .sort((a, b) => b.time - a.time)
        .slice(0, 4)
    : [];

  const claimAll = () => {
    const steps: { label: string; send: (w: WalletClient) => Promise<`0x${string}`> }[] = [];
    if (me?.income) steps.push({ label: "Claim rent", send: (w) => w.writeContract({ address: ADDR.aure!, abi: aureAbi, functionName: "claimIncome", args: [address!], account: address!, chain: w.chain }) });
    if (me?.earned) steps.push({ label: "Claim staking rewards", send: (w) => w.writeContract({ address: ADDR.staking!, abi: stakingAbi, functionName: "claim", args: [], account: address!, chain: w.chain }) });
    if (me?.claimable) steps.push({ label: "Claim redemption", send: (w) => w.writeContract({ address: ADDR.fund!, abi: fundAbi, functionName: "claim", args: [], account: address!, chain: w.chain }) });
    return run(steps);
  };

  return (
    <div className="space-y-5">
      <PageHead title={address ? "Welcome back" : "Portfolio overview"} sub="Overview of the tokenized real estate portfolio, read live from Ink" />

      {address && toClaim > 0 && (
        <Reveal className="panel flex flex-col items-start justify-between gap-4 !border-accent/40 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <RingIcon name="coins" size={46} />
            <div>
              <div className="text-sm text-soft">Ready to claim, in USDT0</div>
              <div className="num text-2xl font-semibold text-accent">{usd(toClaim)}</div>
            </div>
          </div>
          <div>
            <button className="btn btn-accent" disabled={state.status === "wallet" || state.status === "pending"} onClick={claimAll}>
              Claim all <Icon name="arrow" size={16} />
            </button>
            <TxNote state={state} />
          </div>
        </Reveal>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Total value"
          icon="building"
          loading={!p}
          value={value ? <CountUp value={value} format={(n) => usd(n, 0)} /> : "—"}
          sub={ch30 != null ? <Delta value={ch30} suffix="NAV, 30 days" /> : p?.nav ? `NAV $${nav.toFixed(4)}` : "Opens with the first NAV"}
          spark={p?.navHistory.map((n) => n.nav)}
        />
        <Stat
          label="Latest rent"
          icon="coins"
          loading={!p}
          value={last ? <CountUp value={last.amount} format={(n) => usd(n, 0)} /> : "—"}
          sub={last && prev ? <Delta value={last.amount / prev.amount - 1} suffix="vs previous" /> : last ? `Paid ${date(last.time)}` : "No rent paid yet"}
          spark={dists.map((d) => d.amount)}
        />
        <Stat
          label="Occupancy rate"
          icon="overview"
          loading={!p}
          value={occ != null ? <CountUp value={occ * 100} format={(n) => pct(n, 1)} /> : "—"}
          sub={occ != null ? "Weighted by valuation" : "Shown after the first report"}
          side={occ != null ? <Ring value={occ} /> : undefined}
        />
        <Stat
          label="Properties"
          icon="building"
          loading={!p}
          value={p ? <CountUp value={props.length} format={(n) => String(Math.round(n))} /> : "—"}
          sub={props.length ? `${props.filter((x) => x.reports.length).length} with attested reports` : "First property coming soon"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <div className="panel p-6">
          <PanelTitle title="Portfolio performance" sub="NAV per AURE, each point a published valuation" />
          {p && p.navHistory.length >= 2 ? (
            <LineChart points={p.navHistory.map((n) => [n.time, n.nav])} format={(v) => `$${v.toFixed(2)}`} height={250} />
          ) : (
            <Empty icon="chart" title={p?.nav ? `$${nav.toFixed(4)}` : "No NAV yet"}>
              {p?.nav ? "The chart appears after the second valuation." : "Minting opens once the first NAV is published with its report."}
            </Empty>
          )}
        </div>
        <div className="panel flex flex-col p-6">
          <PanelTitle title="Yield distribution" sub="Net rent per payment, in USDT0" />
          {dists.length ? (
            <>
              <Bars
                bars={dists.slice(-6).map((d) => ({ label: new Date(d.periodEnd * 1000).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }), value: d.amount }))}
                format={(v) => usdCompact(v)}
                height={210}
              />
              <div className="mt-auto flex items-center justify-between border-t border-edge pt-4 text-sm">
                <span className="text-soft">Total distributed</span>
                <span className="num text-lg font-semibold text-accent">{usd(dists.reduce((s, d) => s + d.amount, 0), 0)}</span>
              </div>
            </>
          ) : (
            <Empty icon="coins" title="No rent paid yet">The first payment follows the first property. Every payment is recorded here.</Empty>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="panel p-6">
          <PanelTitle title="Portfolio allocation" sub="By property type" />
          {alloc.length ? (
            <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
              <Donut parts={alloc.map((a) => ({ label: a.kind, share: a.share }))} center={String(props.length)} sub={props.length === 1 ? "property" : "properties"} />
              <ul className="w-full min-w-0 space-y-3 text-sm">
                {alloc.map((a, i) => (
                  <li key={a.kind} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: donutColor(i) }} /> {a.kind}
                    </span>
                    <span className="num text-soft">{pct(a.share * 100, 0)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty icon="overview" title="Nothing to split yet">Shown once properties have published valuations.</Empty>
          )}
        </div>

        <div className="panel p-6">
          <PanelTitle title="Top performing property" />
          {top ? (
            <div className="flex gap-4">
              <Photo uri={top.imageURI} kind={top.kind} alt={top.name} className="h-36 w-36 shrink-0 rounded-xl" />
              <div className="min-w-0">
                <div className="serif text-xl leading-snug">{top.name}</div>
                <div className="mt-1 text-sm text-mute">{top.location}</div>
                {topYield != null && (
                  <div className="mt-3 flex items-center gap-1.5 text-accent">
                    <Icon name="star" size={16} /> <span className="num text-lg">{pct(topYield * 100)}</span>
                  </div>
                )}
                <div className="text-xs text-mute">{topYield != null ? "Net yield, latest report, annualised" : "Awaiting first report"}</div>
                <Link href="/app/properties" className="mt-3 inline-flex items-center gap-2 text-sm text-accent hover:text-accent-2">
                  View property <Icon name="arrow" size={15} />
                </Link>
              </div>
            </div>
          ) : (
            <Empty title="First property coming soon">It will appear here with its photo, documents and first report.</Empty>
          )}
        </div>

        <div className="panel p-6">
          <PanelTitle title="Recent activity" />
          {activity.length ? (
            <ul className="space-y-4">
              {activity.map((a, i) => (
                <li key={i} className="flex items-center gap-3">
                  <RingIcon name={a.icon} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{a.title}</div>
                    <div className="text-xs text-mute">{date(a.time)}</div>
                  </div>
                  <div className="num max-w-[45%] truncate text-sm">{a.detail}</div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="clock" title="Nothing yet">NAV posts, new properties and rent payments show up here.</Empty>
          )}
          <Link href="/app/transparency" className="mt-5 inline-flex items-center gap-2 text-sm text-accent hover:text-accent-2">
            View all activity <Icon name="arrow" size={15} />
          </Link>
          {p && <div className="mt-2 text-xs text-mute">Updated {Math.max(0, now - p.readAt) < 60 ? "just now" : `${Math.round((now - p.readAt) / 60)} min ago`}</div>}
        </div>
      </div>
    </div>
  );
}
