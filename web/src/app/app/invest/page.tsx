"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, RingIcon } from "@/components/Icon";
import { CountUp, Reveal } from "@/components/Motion";
import { Photo, STOCK } from "@/components/Photo";
import { PageHead } from "@/components/Shell";
import { Row } from "@/components/ui";
import { ADDR, HOOKIT_URL, STAKING_LIVE, TOKEN_LIVE, X_URL, explorerAddress } from "@/lib/config";
import { useData } from "@/lib/data";
import { amount, short, usd } from "@/lib/format";
import { useWallet } from "@/lib/wallet";

const STEPS = [
  {
    icon: "coins",
    t: "Get AURE",
    d: TOKEN_LIVE
      ? "AURE is live on hookit.fun, on Ink, and trades there at whatever price the market sets."
      : "AURE launches on hookit.fun, on Ink. After the launch it trades there at whatever price the market sets.",
  },
  { icon: "stake", t: "Stake it", d: "Stake AURE as stAURE. Unstaking takes a 7-day cooldown, and staked AURE can't be transferred." },
  { icon: "building", t: "Earn the rent", d: "Each period the property company sends net rent in USDT0. It streams to stakers over 30 days, in proportion to what they stake." },
  { icon: "vote", t: "Vote", d: "stAURE is the vote in an on-chain governor. Proposals set the rent router: the management fee (max 20%), where fees go and who may send rent. A passed proposal waits 2 days in a timelock." },
];

export default function GetAure() {
  const { protocol: p, position: me } = useData();
  const { address } = useWallet();

  return (
    <div className="space-y-5">
      <PageHead title="Get AURE" sub="AURE is Aurelian's token. Stake it to earn the rent from the portfolio's buildings, paid in USDT0." />

      <Reveal className="panel panel-accent overflow-hidden">
        <div className="grid lg:grid-cols-[1.15fr_1fr]">
          <div className="p-8 md:p-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-accent/50 px-3 py-1 text-[0.72rem] font-semibold tracking-[0.14em] text-accent uppercase">
                {TOKEN_LIVE ? "Live on hookit.fun" : "Launching on hookit.fun"}
              </span>
              {!TOKEN_LIVE && <span className="text-sm text-mute">Date to be announced</span>}
            </div>
            <h2 className="serif mt-6 text-5xl leading-tight">
              {TOKEN_LIVE ? (
                <>
                  AURE is <span className="text-accent">live.</span>
                </>
              ) : (
                <>
                  AURE launches on <span className="text-accent">hookit.fun.</span>
                </>
              )}
            </h2>
            <p className="mt-5 max-w-lg leading-relaxed text-soft">
              {TOKEN_LIVE
                ? STAKING_LIVE
                  ? "Get AURE on hookit.fun, then stake it here to start earning rent."
                  : "Get AURE on hookit.fun. Staking for rent opens here once the staking contracts are deployed and verified."
                : "The launch date isn't set yet. It will be announced on X first. Until then, no AURE exists: any token using the name before the launch isn't Aurelian's."}
            </p>
            {ADDR.aure && <ContractBox address={ADDR.aure} />}
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={HOOKIT_URL} target="_blank" rel="noreferrer" className="btn btn-accent">
                {TOKEN_LIVE ? "Get AURE on hookit.fun" : "Visit hookit.fun"} <Icon name="external" size={15} />
              </a>
              {STAKING_LIVE ? (
                <Link href="/app/stake" className="btn btn-line">
                  Stake to earn rent <Icon name="arrow" size={16} />
                </Link>
              ) : (
                <a href={X_URL} target="_blank" rel="noreferrer" className="btn btn-line">
                  {TOKEN_LIVE ? "Updates on X" : "Follow for the date"} <Icon name="external" size={15} />
                </a>
              )}
            </div>
          </div>
          <Photo stock={STOCK.tower} alt="Glass towers seen from below" className="min-h-[260px] w-full" />
        </div>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal key={s.t} delay={i * 0.05} className="panel p-6">
            <RingIcon name={s.icon} />
            <div className="mt-5 flex items-baseline gap-2">
              <span className="num text-sm text-accent">0{i + 1}</span>
              <h3 className="serif text-2xl">{s.t}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-soft">{s.d}</p>
          </Reveal>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="panel p-7">
          <div className="label mb-4">The token</div>
          <div className="divide-y divide-edge border-y border-edge">
            <Row k="Name" v="Aurelian (AURE)" />
            <Row k="Network" v="Ink" />
            <Row k="Launch" v={TOKEN_LIVE ? "hookit.fun" : "hookit.fun, date to be announced"} />
            <Row
              k="Contract"
              v={
                ADDR.aure ? (
                  <a href={explorerAddress(ADDR.aure)} target="_blank" rel="noreferrer" className="num inline-flex items-center gap-1.5 text-accent hover:text-accent-2">
                    {short(ADDR.aure)} <Icon name="external" size={13} />
                  </a>
                ) : (
                  "Published here at launch"
                )
              }
            />
            <Row k="Supply" v={p?.aureSupply != null ? <CountUp value={p.aureSupply} format={(n) => amount(n, 0)} /> : "Set by the hookit.fun launch"} />
            <Row k="Rent paid in" v="USDT0, to stakers" />
          </div>
        </div>

        <div className="panel p-7">
          <div className="label mb-4">Good to know</div>
          <ul className="space-y-4 text-sm leading-relaxed text-soft">
            <li className="flex gap-3">
              <Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />
              AURE's price is set by the market on hookit.fun. Aurelian doesn't buy back or redeem AURE at a set price.
            </li>
            <li className="flex gap-3">
              <Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />
              Rent goes to staked AURE only. AURE sitting in a wallet doesn't earn rent.
            </li>
            <li className="flex gap-3">
              <Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />
              Every property, valuation and rent payment is published on Ink. See Properties and Proof of Performance.
            </li>
            <li className="flex gap-3">
              <Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />
              Only use the contract address shown on this page once it's published.
            </li>
          </ul>
          {address && me && (
            <div className="mt-6 border-t border-edge pt-5">
              <div className="label">Your AURE</div>
              <div className="serif mt-1 text-3xl">
                {amount(me.aure, 4)} <span className="text-lg text-accent-2">AURE</span>
              </div>
              {STAKING_LIVE && me.earned > 0 && <div className="mt-1 text-sm text-mute">{usd(me.earned)} rent ready to claim on Stake &amp; Yield</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The one AURE contract address, in full, with copy and explorer links. */
function ContractBox({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the address is still selectable */
    }
  };
  return (
    <div className="mt-6 rounded-xl border border-accent/40 bg-black/30 p-4">
      <div className="text-xs tracking-[0.14em] text-mute uppercase">AURE contract address (Ink)</div>
      <div className="num mt-2 font-mono text-[0.95rem] break-all select-all text-accent-2">{address}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn btn-line !px-3 !py-1.5 text-xs">
          {copied ? "Copied" : "Copy address"}
        </button>
        <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="btn btn-ghost !px-3 !py-1.5 text-xs">
          View on explorer <Icon name="external" size={13} />
        </a>
      </div>
      <div className="mt-3 text-xs text-mute">Any other address using the AURE name isn&apos;t Aurelian&apos;s.</div>
    </div>
  );
}
