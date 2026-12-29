"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { WalletClient } from "viem";
import { Connect } from "@/components/Connect";
import { Icon, RingIcon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { STOCK } from "@/lib/photos";
import { PageHead } from "@/components/Shell";
import { AmountInput, DocLink, PanelTitle, Row, TxNote } from "@/components/ui";
import { aureAbi, erc20Abi, fundAbi } from "@/lib/abi";
import { ADDR, USDT0, explorerAddress } from "@/lib/config";
import { useData, useNow } from "@/lib/data";
import { ago, amount, date, parseUnitsSafe, pct, short, usd } from "@/lib/format";
import { owned, portfolioValue, trailingYield } from "@/lib/metrics";
import { useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

const QUICK = [1_000, 5_000, 10_000];

export default function Invest() {
  const { protocol: p } = useData();
  const [tab, setTab] = useState<"mint" | "redeem">("mint");
  const now = useNow(30_000);
  const value = p ? portfolioValue(p) : null;

  const closedWhy = !p
    ? null
    : !p.nav
      ? "Minting opens once the first NAV is published."
      : !p.navFresh
        ? "The NAV is older than allowed. Minting and payouts resume when the valuer publishes a new one."
        : !p.open
          ? "The fund is paused."
          : null;

  return (
    <div>
      <PageHead title="Invest in tokenized real estate" sub="Mint AURE at NAV with USDT0 for a share of every building in the portfolio." />
      <div className="panel p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[0.78rem] font-semibold tracking-[0.1em] text-accent uppercase">The portfolio</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h2 className="serif text-[2rem] leading-tight">Aurelian Portfolio</h2>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/8 px-3 py-1 text-sm text-accent-2">
                <Icon name="building" size={15} /> AURE
              </span>
              {p && (
                <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${closedWhy ? "border-edge-2 text-mute" : "border-up/40 text-up"}`}>
                  <span className={closedWhy ? "h-[7px] w-[7px] rounded-full bg-mute" : "live-dot"} /> {closedWhy ? "Closed" : "Open"}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-sm text-soft">
              <Icon name="pin" size={15} /> {p && owned(p.properties).length ? `${owned(p.properties).length} properties` : "First property coming soon"} · on Ink
            </div>
          </div>
          <Link href="/app/properties" className="btn btn-ghost">
            <Icon name="menu" size={16} /> View all properties
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-y-4 md:grid-cols-4 md:divide-x md:divide-edge">
          <Meta k="Asset type" v="Income real estate" />
          <Meta k="Token" v="AURE · ERC-20" />
          <Meta k="Portfolio value" v={value ? usd(value, 0) : "—"} />
          <Meta
            k="NAV per AURE"
            v={
              p?.nav ? (
                <span>
                  ${p.nav.nav.toFixed(4)} <span className="text-xs text-mute">· {ago(now - p.nav.time)}</span>
                </span>
              ) : (
                "Not published yet"
              )
            }
          />
        </div>

        <Gallery />

        <div className="mt-6 inline-flex gap-1 rounded-xl border border-edge p-1">
          <button className="tab" data-on={tab === "mint"} onClick={() => setTab("mint")}>
            Invest
          </button>
          <button className="tab" data-on={tab === "redeem"} onClick={() => setTab("redeem")}>
            Redeem
          </button>
        </div>
        {closedWhy && <p className="mt-4 rounded-lg border border-edge-2 bg-white/2 px-4 py-3 text-sm text-soft">{closedWhy}</p>}
        <div className="mt-5">{tab === "mint" ? <Mint closed={Boolean(closedWhy)} /> : <Redeem closed={Boolean(closedWhy)} />}</div>
      </div>

      <div className="panel mt-5 p-6">
        <PanelTitle
          title="Fund terms"
          right={p?.nav ? <DocLink uri={p.nav.reportURI} hash={p.nav.reportHash} label={`Valuation report${p.nav.byName ? ` · ${p.nav.byName}` : ""}`} /> : null}
        />
        <div className="grid gap-x-10 md:grid-cols-2">
          <div className="divide-y divide-edge">
            <Row k="Mint fee" v={p ? `${(p.mintFeeBps / 100).toFixed(2)}%` : "—"} />
            <Row k="Redeem fee" v={p ? `${(p.redeemFeeBps / 100).toFixed(2)}%` : "—"} />
            <Row k="Minimum investment" v={p ? usd(p.minDeposit, 0) : "—"} />
          </div>
          <div className="divide-y divide-edge">
            <Row k="Supply cap" v={p ? (p.supplyCap ? `${amount(p.supplyCap, 0)} AURE` : "None") : "—"} />
            <Row k="AURE in circulation" v={p ? amount(p.supply) : "—"} />
            <Row
              k="Deposits go to"
              v={
                p ? (
                  <a href={explorerAddress(p.custodian)} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-2">
                    {short(p.custodian)}
                  </a>
                ) : (
                  "—"
                )
              }
            />
          </div>
        </div>
        {p?.restricted && <p className="mt-3 text-xs text-mute">Holding AURE is limited to approved addresses.</p>}
      </div>
    </div>
  );
}

function Meta({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="md:px-6 md:first:pl-0">
      <div className="text-sm text-soft">{k}</div>
      <div className="mt-1 font-medium">{v}</div>
    </div>
  );
}

/** Photos of the properties the fund owns; an illustrative photo until the first one is listed. */
function Gallery() {
  const { protocol: p } = useData();
  const [i, setI] = useState(0);
  const shots = (p ? owned(p.properties) : []).filter((x) => x.imageURI);
  const cur = shots.length ? shots[i % shots.length] : null;
  return (
    <div className="relative mt-6">
      {cur ? (
        <Photo uri={cur.imageURI} kind={cur.kind} alt={cur.name} className="h-[200px] w-full rounded-xl md:h-[230px]" />
      ) : (
        <Photo stock={STOCK.tower} alt="City office towers at dusk" className="h-[200px] w-full rounded-xl md:h-[230px]" />
      )}
      {cur && (
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-sm backdrop-blur">
          {cur.name} · {(i % shots.length) + 1} / {shots.length}
        </span>
      )}
      {shots.length > 1 && (
        <button onClick={() => setI(i + 1)} aria-label="Next photo" className="absolute right-3 bottom-3 grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur hover:bg-black/80">
          <Icon name="arrow" size={18} />
        </button>
      )}
    </div>
  );
}

function Mint({ closed }: { closed: boolean }) {
  const { protocol: p, position: me } = useData();
  const { address } = useWallet();
  const { state, run } = useTx();
  const now = useNow(60_000);
  const [text, setText] = useState("");
  const raw = parseUnitsSafe(text, 6);
  const usdIn = raw ? Number(raw) / 1e6 : 0;
  const fee = p ? (usdIn * p.mintFeeBps) / 10_000 : 0;
  const out = p?.nav ? (usdIn - fee) / p.nav.nav : 0;
  const yld = p ? trailingYield(p, now) : null;
  const tooSmall = Boolean(raw && p && usdIn < p.minDeposit);
  const tooBig = Boolean(raw && me && raw > me.usdtRaw);
  const busy = state.status === "wallet" || state.status === "pending";

  const submit = async () => {
    if (!raw || !address || !p?.nav) return;
    const minOut = BigInt(Math.floor(out * 0.995 * 1e6)) * 10n ** 12n; // 0.5% tolerance in case NAV moves while signing
    const steps: { label: string; send: (w: WalletClient) => Promise<`0x${string}`> }[] = [];
    if ((me?.allowFund ?? 0n) < raw)
      steps.push({ label: "Approve USDT0", send: (w) => w.writeContract({ address: USDT0, abi: erc20Abi, functionName: "approve", args: [ADDR.fund!, raw], account: address, chain: w.chain }) });
    steps.push({ label: "Mint AURE", send: (w) => w.writeContract({ address: ADDR.fund!, abi: fundAbi, functionName: "deposit", args: [raw, minOut, address], account: address, chain: w.chain }) });
    if (await run(steps)) setText("");
  };

  return (
    <div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[0.78rem] font-semibold tracking-[0.1em] text-accent uppercase">Investment amount</div>
          <AmountInput value={text} onChange={setText} token="USDT0" balance={me ? amount(me.usdt) : undefined} onMax={me ? () => setText(String(me.usdt)) : undefined} />
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-edge p-1">
            {QUICK.map((q) => (
              <button key={q} className="tab text-center" data-on={usdIn === q} onClick={() => setText(String(q))}>
                {usd(q, 0)}
              </button>
            ))}
          </div>
          <div className="mt-2.5 text-xs text-mute">Minimum investment: {p ? usd(p.minDeposit, 0) : "—"} · fee {p ? `${(p.mintFeeBps / 100).toFixed(2)}%` : "—"}</div>
        </div>

        <div className="rounded-2xl border border-edge bg-[#111112] p-5">
          <div className="text-[0.78rem] font-semibold tracking-[0.1em] text-accent uppercase">Net rental yield</div>
          <div className="num mt-2 text-[2.6rem] leading-none font-medium text-accent">{yld != null ? pct(yld * 100) : "—"}</div>
          <div className="mt-2 text-sm text-soft">{yld != null ? "Trailing, from rent actually paid" : "Shown once rent has been paid"}</div>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-edge pt-4">
            <div className="flex items-start gap-3">
              <RingIcon name="coins" size={36} />
              <div>
                <div className="text-xs text-soft">Annual rent at that rate</div>
                <div className="num mt-0.5 text-lg">{yld != null && usdIn ? usd((usdIn - fee) * yld) : "—"}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RingIcon name="layers" size={36} />
              <div>
                <div className="text-xs text-soft">You receive</div>
                <div className="num mt-0.5 text-lg">{out > 0 ? `${amount(out, 4)} AURE` : "—"}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 grid items-center gap-5 rounded-2xl border border-edge p-5 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <Point t="You will receive" d="A share of the whole portfolio and its rent" />
        <Point t="Rental income" d="Paid in USDT0 each period, claim any time" />
        <Point t="Blockchain" d="Fully on-chain on Ink, every report public" />
        <div className="min-w-[230px]">
          {!address ? (
            <Connect />
          ) : (
            <button className="btn btn-accent w-full flex-col !items-stretch !gap-0 !rounded-xl !px-6 !py-3.5" disabled={closed || !raw || tooSmall || tooBig || busy} onClick={submit}>
              <span className="flex items-center justify-between text-lg">
                {busy ? "Working…" : tooBig ? "Not enough USDT0" : tooSmall ? `Minimum ${usd(p!.minDeposit, 0)}` : "Invest"} <Icon name="arrow" size={19} />
              </span>
              <span className="text-left text-xs font-medium opacity-80">Confirm in your wallet</span>
            </button>
          )}
        </div>
      </div>
      <TxNote state={state} />
    </div>
  );
}

function Point({ t, d }: { t: string; d: string }) {
  return (
    <div className="lg:border-r lg:border-edge lg:pr-5">
      <div className="text-[0.74rem] font-semibold tracking-[0.1em] text-accent uppercase">{t}</div>
      <div className="mt-1 text-sm text-soft">{d}</div>
    </div>
  );
}

function Redeem({ closed }: { closed: boolean }) {
  const { protocol: p, position: me } = useData();
  const { address } = useWallet();
  const { state, run } = useTx();
  const [text, setText] = useState("");
  const raw = parseUnitsSafe(text, 18);
  const aureIn = raw ? Number(raw) / 1e18 : 0;
  const gross = p?.nav ? aureIn * p.nav.nav : 0;
  const est = p ? gross * (1 - p.redeemFeeBps / 10_000) : 0;
  const tooBig = Boolean(raw && me && raw > me.aureRaw);
  const busy = state.status === "wallet" || state.status === "pending";
  const open = me?.requests.filter((r) => !r.done) ?? [];
  const queueAhead = p ? p.queued : 0;
  const canProcess = Boolean(p && p.queued > 0 && p.buffer > 0 && !closed);

  const request = async () => {
    if (!raw || !address) return;
    const steps = [];
    if ((me?.allowFundAure ?? 0n) < raw)
      steps.push({ label: "Approve AURE", send: (w: import("viem").WalletClient) => w.writeContract({ address: ADDR.aure!, abi: aureAbi, functionName: "approve", args: [ADDR.fund!, raw], account: address, chain: w.chain }) });
    steps.push({ label: "Join the queue", send: (w: import("viem").WalletClient) => w.writeContract({ address: ADDR.fund!, abi: fundAbi, functionName: "requestRedeem", args: [raw], account: address, chain: w.chain }) });
    if (await run(steps)) setText("");
  };
  const call = (label: string, functionName: "claim" | "processRedemptions" | "cancelRedeem", args: readonly bigint[] = []) =>
    run([{ label, send: (w) => w.writeContract({ address: ADDR.fund!, abi: fundAbi, functionName, args: args as never, account: address!, chain: w.chain }) }]);

  return (
    <div>
      <div className="label mb-3">AURE to redeem</div>
      <AmountInput value={text} onChange={setText} token="AURE" balance={me ? amount(me.aure, 4) : undefined} onMax={me ? () => setText(String(Number(me.aureRaw) / 1e18)) : undefined} />

      <div className="mt-6 divide-y divide-edge rounded-xl border border-edge px-5">
        <Row k="Estimated payout at today's NAV" v={usd(est)} />
        <Row k="AURE in the queue" v={amount(queueAhead, 2)} />
        <Row k="USDT0 ready for payouts" v={p ? usd(p.buffer) : "—"} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-mute">
        Requests are paid in order, at the NAV current when yours is paid. Queued AURE stops earning rent. You can cancel any time before it is paid.
      </p>

      <div className="mt-6">
        {!address ? (
          <Connect />
        ) : (
          <button className="btn btn-accent w-full !py-4 text-base" disabled={closed || !raw || tooBig || busy} onClick={request}>
            {busy ? "Working…" : tooBig ? "Not enough AURE" : "Join the queue"} <Icon name="arrow" size={17} />
          </button>
        )}
        <TxNote state={state} />
      </div>

      {address && (
        <div className="mt-8 border-t border-edge pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="label">Ready to claim</div>
              <div className="serif mt-1 text-3xl text-accent-2">{usd(me?.claimable ?? 0)}</div>
            </div>
            <div className="flex gap-2">
              {canProcess && (
                <button className="btn btn-ghost" disabled={busy} onClick={() => call("Pay the queue", "processRedemptions", [25n])}>
                  Pay the queue
                </button>
              )}
              <button className="btn btn-accent" disabled={busy || !me?.claimable} onClick={() => call("Claim USDT0", "claim")}>
                Claim
              </button>
            </div>
          </div>
          {open.length > 0 && (
            <ul className="mt-5 space-y-2">
              {open.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-edge px-4 py-3 text-sm">
                  <span>
                    <span className="num text-accent-2">{amount(r.amount, 4)} AURE</span> <span className="text-mute">· queued {date(r.time)}</span>
                  </span>
                  <button className="text-soft hover:text-down" disabled={busy} onClick={() => call("Cancel request", "cancelRedeem", [BigInt(r.id)])}>
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
