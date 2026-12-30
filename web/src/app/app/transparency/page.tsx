"use client";

import { useState, type ReactNode } from "react";
import { Meter } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { CountUp, Skeleton } from "@/components/Motion";
import { Photo } from "@/components/Photo";
import { PageHead } from "@/components/Shell";
import { Delta, DocLink, Empty, PanelTitle, Row } from "@/components/ui";
import { STAKING_LIVE, TOKEN_LIVE, ADDR, explorerAddress, ipfs } from "@/lib/config";
import { useData, useNow } from "@/lib/data";
import { amount, date, pct, short, usd, usdCompact } from "@/lib/format";
import { attestedValue, navChange, netRent, occupancy, owned, portfolioValue } from "@/lib/metrics";

const CONTRACTS: [string, keyof typeof ADDR][] = [
  ["AURE token (hookit.fun)", "aure"],
  ["Valuation oracle", "oracle"],
  ["Property registry", "registry"],
  ["Income router", "router"],
  ["stAURE staking", "staking"],
  ["Rewards drop", "drop"],
  ["Governor", "governor"],
  ["Timelock", "timelock"],
];

function Kpi({ icon, label, value, sub, loading }: { icon: string; label: string; value: ReactNode; sub?: ReactNode; loading?: boolean }) {
  return (
    <div className="panel flex items-start gap-4 p-5">
      <Icon name={icon} size={30} className="mt-1 shrink-0 text-accent" />
      <div className="min-w-0">
        <div className="text-[0.74rem] font-semibold tracking-[0.08em] uppercase">{label}</div>
        <div className="num mt-1.5 text-[1.9rem] leading-none font-semibold">{loading ? <Skeleton className="h-8 w-28" /> : value}</div>
        {sub && <div className="mt-2 text-[0.8rem] text-soft">{sub}</div>}
      </div>
    </div>
  );
}

function Change({ now, before }: { now?: number; before?: number }) {
  if (now == null || !before) return null;
  const c = now / before - 1;
  return <div className={`text-xs ${c >= 0 ? "text-up" : "text-down"}`}>{c >= 0 ? "+" : ""}{pct(c * 100, 1)} vs last report</div>;
}

const FEATURES = [
  { icon: "shield", t: "Transparent & attested", d: "Every figure comes from a report signed on-chain by a named valuer or manager." },
  { icon: "network", t: "On-chain record", d: "Properties, valuations, rent and where it went are stored on Ink and can be checked by anyone." },
  { icon: "doc", t: "Reports you can open", d: "Each entry links to the document behind it, with a hash so it can't be swapped." },
  { icon: "lock", t: "Built-in limits", d: "A valuer can only move the valuation so far in one update, and the management fee is capped at 20% in code." },
];

export default function Transparency() {
  const { protocol: p } = useData();
  const now = useNow(60_000);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("All");
  const value = p ? portfolioValue(p) : null;
  const attested = p ? attestedValue(p.properties) : null;
  const rent12 = p ? netRent(p.distributions, now) : 0;
  const occ = p ? occupancy(p.properties) : null;
  const props = p ? owned(p.properties) : [];
  const audited = props.filter((x) => x.reports.length > 0).length;
  const shown = props.filter((x) => (kind === "All" || x.kind === kind) && `${x.name} ${x.location}`.toLowerCase().includes(q.toLowerCase()));
  const kinds = ["All", ...new Set(props.map((x) => x.kind))];
  const ch30 = p ? navChange(p, 30) : null;

  return (
    <div className="space-y-5">
      <PageHead
        title="Proof of Performance"
        sub="Live property performance, attested data and report trails."
        right={
          p && (
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <div className="flex items-center gap-2 text-up">
                  <span className="live-dot" /> Live
                </div>
                <div className="text-mute">Updated at block #{p.block.toString()}</div>
              </div>
              {p.nav?.reportURI && (
                <a href={ipfs(p.nav.reportURI)} target="_blank" rel="noreferrer" className="btn btn-ghost">
                  <Icon name="download" size={17} /> Latest report
                </a>
              )}
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon="chart" label="Total portfolio value" loading={!p} value={value ? <CountUp value={value} format={usdCompact} /> : "—"} sub={ch30 != null ? <Delta value={ch30} suffix="30 days" /> : p?.nav ? `Valued ${date(p.nav.time)}` : "No valuation yet"} />
        <Kpi icon="coins" label="Net rent, 12 months" loading={!p} value={rent12 ? <CountUp value={rent12} format={usdCompact} /> : "—"} sub={p ? `${p.distributions.length} payment${p.distributions.length === 1 ? "" : "s"} recorded` : ""} />
        <Kpi icon="overview" label="Average occupancy" loading={!p} value={occ != null ? <CountUp value={occ * 100} format={(n) => pct(n, 1)} /> : "—"} sub="Weighted by valuation" />
        <Kpi icon="building" label="Properties tracked" loading={!p} value={p ? String(props.length) : "—"} sub={props.length ? `${audited} of ${props.length} with attested reports` : "First property coming soon"} />
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6 pb-4">
          <div className="flex items-start gap-3">
            <Icon name="building" size={26} className="mt-0.5 text-accent" />
            <div>
              <h2 className="text-[0.9rem] font-semibold tracking-[0.08em] uppercase">Property performance overview</h2>
              <p className="text-sm text-soft">Latest attested report for every property{attested != null ? ` · attested value ${usdCompact(attested)}` : ""}</p>
            </div>
          </div>
          {props.length > 0 && (
            <div className="flex flex-wrap gap-3">
              <label className="field flex items-center gap-2 px-3 py-2">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search properties…" className="w-44 bg-transparent text-sm outline-none placeholder:text-mute" />
                <Icon name="search" size={16} className="text-soft" />
              </label>
              <select value={kind} onChange={(e) => setKind(e.target.value)} className="field px-3 py-2 text-sm outline-none">
                {kinds.map((k) => (
                  <option key={k} value={k} className="bg-panel">
                    {k === "All" ? "All properties" : k}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {!props.length ? (
          <Empty title="No properties yet">Each property will be listed here with its photo, occupancy, rent, valuation and who attested them.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-y border-edge bg-white/[0.015] text-left text-xs tracking-[0.04em] text-soft uppercase">
                  <th className="px-6 py-3 font-medium">Property</th>
                  <th className="py-3 font-medium">Location</th>
                  <th className="py-3 font-medium">Occupancy</th>
                  <th className="py-3 font-medium">Net rent (period)</th>
                  <th className="py-3 font-medium">Valuation</th>
                  <th className="py-3 pr-6 font-medium">Attested</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((x) => {
                  const r = x.reports.at(-1);
                  const b = x.reports.at(-2);
                  return (
                    <tr key={x.id} className="border-b border-edge last:border-0">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <Photo uri={x.imageURI} kind={x.kind} alt={x.name} className="h-14 w-20 shrink-0 rounded-lg" />
                          <div>
                            <div className="font-semibold">{x.name}</div>
                            <div className="text-xs text-mute">
                              Property #{x.id} · {x.kind}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 text-soft">{x.location}</td>
                      <td className="py-3.5">
                        {r ? (
                          <>
                            <span className="num mr-2">{pct(r.occupancy * 100, 1)}</span>
                            <Meter value={r.occupancy} />
                            <Change now={r.occupancy} before={b?.occupancy} />
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5">
                        {r ? (
                          <>
                            <div className="num">{usd(r.grossRent - r.expenses, 0)}</div>
                            <Change now={r.grossRent - r.expenses} before={b ? b.grossRent - b.expenses : undefined} />
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5">
                        {r ? (
                          <>
                            <div className="num">{usd(r.valuation, 0)}</div>
                            <Change now={r.valuation} before={b?.valuation} />
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 pr-6">
                        {r ? (
                          <div className="flex items-start gap-2">
                            <Icon name="check" size={18} className="mt-0.5 text-up" />
                            <div>
                              <div className="text-up">Attested</div>
                              <div className="text-xs text-mute">{date(r.time)}</div>
                              <div className="text-xs text-mute">
                                By: {r.attesterName || short(r.attester)} · <DocLink uri={r.reportURI} hash={r.reportHash} />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-mute">Awaiting first report</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {shown.length === 0 && <div className="p-6 text-center text-sm text-mute">No property matches.</div>}
          </div>
        )}
        {props.length > 0 && <div className="border-t border-edge px-6 py-3 text-sm text-mute">Showing {shown.length} of {props.length} properties</div>}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="panel p-6">
          <PanelTitle title="Valuation history" sub="Each valuation of the whole portfolio, with the report behind it" />
          {p && p.navHistory.length ? (
            <ul className="divide-y divide-edge">
              {[...p.navHistory].reverse().slice(0, 12).map((n, i, arr) => {
                const prev = arr[i + 1];
                const ch = prev ? n.nav / prev.nav - 1 : null;
                return (
                  <li key={n.time + i} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <div className="num text-base text-accent-2">{usd(n.nav, 0)}</div>
                      <div className="text-xs text-mute">{date(n.time)} · {n.byName || short(n.by)}</div>
                    </div>
                    <div className="flex items-center gap-5">
                      {ch != null && <span className={`num text-xs ${ch >= 0 ? "text-up" : "text-down"}`}>{ch >= 0 ? "+" : ""}{pct(ch * 100)}</span>}
                      <DocLink uri={n.reportURI} hash={n.reportHash} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty icon="chart" title="No valuation yet">The first valuation is published once the fund owns its first building.</Empty>
          )}
        </div>

        <div className="panel p-6">
          <PanelTitle title="Rent payments" sub="Each payment and where it went" />
          {p && p.distributions.length ? (
            <ul className="divide-y divide-edge">
              {[...p.distributions].reverse().slice(0, 12).map((d) => (
                <li key={d.index} className="py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="num text-base text-accent-2">{usd(d.amount)}</span>
                    <span className="text-xs text-mute">{date(d.periodStart)} – {date(d.periodEnd)}</span>
                  </div>
                  <div className="mt-1 text-xs text-mute">
                    Stakers {usd(d.toStakers)}{d.managementFee ? ` · Management ${usd(d.managementFee)}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="coins" title="No rent paid yet">Every payment will be listed here.</Empty>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="panel p-6">
          <PanelTitle title="Rent totals" sub="All time, in USDT0" />
          <div className="divide-y divide-edge">
            <Row k="Rent payments recorded" v={p ? String(p.distributions.length) : "—"} />
            <Row k="Streamed to stakers" v={p ? usd(p.totalStreamed) : "—"} />
            <Row k="Management fees" v={p ? usd(p.distributions.reduce((s, d) => s + d.managementFee, 0)) : "—"} />
            <Row k="Management fee now" v={p && ADDR.router ? pct(p.managementBps / 100, 2) : "—"} />
            <Row k="AURE staked" v={p && ADDR.staking ? amount(p.staked) : "—"} />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-mute">
            {STAKING_LIVE
              ? "AURE is live and staking is open. Rent starts with the first property; every payment will be listed here."
              : TOKEN_LIVE
              ? "AURE is live on hookit.fun. Rent and staking start once the staking contracts are deployed. The property registry is live now."
              : "Rent and staking start after AURE launches on hookit.fun and the staking contracts are deployed around it. The property registry is live now."}
          </p>
        </div>
        <div className="panel p-6">
          <PanelTitle title="Contracts" sub="All on Ink" />
          <div className="divide-y divide-edge">
            {CONTRACTS.map(([label, key]) => (
              <Row
                key={key}
                k={label}
                v={ADDR[key] ? <a href={explorerAddress(ADDR[key]!)} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-2">{short(ADDR[key]!)}</a> : <span className="text-mute">After the AURE launch</span>}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="panel grid gap-6 p-6 md:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-edge">
        {FEATURES.map((f) => (
          <div key={f.t} className="flex gap-3.5 xl:pl-6 xl:first:pl-0">
            <Icon name={f.icon} size={30} className="shrink-0 text-accent" />
            <div>
              <div className="text-[0.78rem] font-semibold tracking-[0.08em] uppercase">{f.t}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-soft">{f.d}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
