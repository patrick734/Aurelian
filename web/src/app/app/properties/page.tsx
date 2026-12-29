"use client";

import { useState } from "react";
import { Building } from "@/components/Building";
import { Meter } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { Reveal, Skeleton } from "@/components/Motion";
import { PageHead } from "@/components/Shell";
import { DocLink, Empty, PanelTitle } from "@/components/ui";
import { explorerAddress } from "@/lib/config";
import { useData } from "@/lib/data";
import { date, pct, short, usd, usdCompact } from "@/lib/format";
import type { Property } from "@/lib/protocol";

export default function Properties() {
  const { protocol: p } = useData();
  const [open, setOpen] = useState<number | null>(null);
  const list = p ? [...p.properties].sort((a, b) => Number(a.soldAt > 0) - Number(b.soldAt > 0) || a.id - b.id) : [];
  const selected = list.find((x) => x.id === open);

  return (
    <div>
      <PageHead title="Properties" sub="Every building the fund owns, with its documents and attested reports." />
      {!p ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80 w-full !rounded-[14px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="panel">
          <Empty title="First property coming soon">
            When the fund buys its first building it appears here with its title and company documents, their on-chain fingerprint, and each period&apos;s valuation,
            occupancy and rent, signed by a named valuer or manager. Nothing is shown before it is real.
          </Empty>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((x, i) => (
              <Reveal key={x.id} delay={i * 0.04}>
                <Card x={x} on={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)} />
              </Reveal>
            ))}
          </div>
          {selected && <Detail x={selected} />}
        </>
      )}
    </div>
  );
}

function Card({ x, on, onClick }: { x: Property; on: boolean; onClick: () => void }) {
  const r = x.reports.at(-1);
  return (
    <button onClick={onClick} className={`panel block w-full overflow-hidden text-left transition-colors ${on ? "panel-accent" : "hover:border-edge-2"}`}>
      <Building kind={x.kind} className="h-40 w-full border-b border-edge bg-[#0e0e10]" />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="serif text-2xl">{x.name}</div>
            <div className="mt-0.5 text-sm text-mute">{x.location}</div>
          </div>
          <span className="rounded-full border border-accent/40 px-2.5 py-1 text-[0.68rem] tracking-[0.1em] text-accent uppercase">{x.soldAt ? "Sold" : x.kind}</span>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-edge pt-4 text-sm">
          <div>
            <div className="text-xs text-mute">Valuation</div>
            <div className="num mt-1">{r ? usdCompact(r.valuation) : "—"}</div>
          </div>
          <div>
            <div className="text-xs text-mute">Occupancy</div>
            <div className="num mt-1">{r ? pct(r.occupancy * 100, 1) : "—"}</div>
          </div>
          <div>
            <div className="text-xs text-mute">Net rent</div>
            <div className="num mt-1">{r ? usdCompact(r.grossRent - r.expenses) : "—"}</div>
          </div>
        </div>
      </div>
    </button>
  );
}

function Detail({ x }: { x: Property }) {
  return (
    <Reveal className="panel mt-6 p-6 md:p-7">
      <PanelTitle
        title={x.name}
        sub={`${x.location} · ${x.kind} · listed ${date(x.listedAt)}${x.soldAt ? ` · sold ${date(x.soldAt)}` : ""}`}
        right={<DocLink uri={x.docsURI} hash={x.docsHash} label="Title & company documents" />}
      />
      <div className="mb-5 rounded-lg border border-edge px-4 py-3 text-xs text-mute">
        Document fingerprint <span className="num break-all text-soft">{x.docsHash}</span>
      </div>
      {x.reports.length === 0 ? (
        <Empty icon="doc" title="No report yet">The first valuation and performance report is published after the first full period.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-xs text-mute">
                <th className="py-2 font-normal">Period</th>
                <th className="py-2 font-normal">Occupancy</th>
                <th className="py-2 text-right font-normal">Gross rent</th>
                <th className="py-2 text-right font-normal">Costs</th>
                <th className="py-2 text-right font-normal">Valuation</th>
                <th className="py-2 pl-6 font-normal">Attested by</th>
                <th className="py-2 font-normal" />
              </tr>
            </thead>
            <tbody>
              {[...x.reports].reverse().map((r, i) => (
                <tr key={i} className="border-t border-edge">
                  <td className="py-3">{date(r.periodStart)} – {date(r.periodEnd)}</td>
                  <td className="py-3">
                    <span className="num mr-2">{pct(r.occupancy * 100, 1)}</span>
                    <Meter value={r.occupancy} />
                  </td>
                  <td className="num py-3 text-right">{usd(r.grossRent, 0)}</td>
                  <td className="num py-3 text-right">{usd(r.expenses, 0)}</td>
                  <td className="num py-3 text-right">{usd(r.valuation, 0)}</td>
                  <td className="py-3 pl-6">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="check" size={14} className="text-up" />
                      {r.attesterName || (
                        <a href={explorerAddress(r.attester)} target="_blank" rel="noreferrer" className="hover:text-accent">
                          {short(r.attester)}
                        </a>
                      )}
                    </span>
                    <div className="text-xs text-mute">{date(r.time)}</div>
                  </td>
                  <td className="py-3 text-right">
                    <DocLink uri={r.reportURI} hash={r.reportHash} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Reveal>
  );
}
