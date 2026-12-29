"use client";

import { useState } from "react";
import type { WalletClient } from "viem";
import { Connect } from "@/components/Connect";
import { Icon, RingIcon } from "@/components/Icon";
import { CountUp } from "@/components/Motion";
import { PageHead } from "@/components/Shell";
import { AmountInput, PanelTitle, Row, TxNote } from "@/components/ui";
import { aureAbi, stakingAbi } from "@/lib/abi";
import { ADDR } from "@/lib/config";
import { useData, useNow } from "@/lib/data";
import { amount, duration, parseUnitsSafe, pct, usd } from "@/lib/format";
import { stakingStreamApr, trailingYield } from "@/lib/metrics";
import { useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

export default function Stake() {
  const { protocol: p, position: me } = useData();
  const { address } = useWallet();
  const now = useNow(5_000);
  const { state, run } = useTx();
  const [tab, setTab] = useState<"stake" | "unstake">("stake");
  const [text, setText] = useState("");

  const nav = p?.nav?.nav ?? 0;
  const base = p ? trailingYield(p, now) : null;
  const stream = p ? stakingStreamApr(p, now) : null;
  const total = base != null || stream != null ? (base ?? 0) + (stream ?? 0) : null;
  const share = me && p && p.staked > 0 ? me.staked / p.staked : 0;
  const monthly = me && total != null ? (me.staked * nav * total) / 12 : null;

  const raw = parseUnitsSafe(text, 18);
  const max = tab === "stake" ? me?.aureRaw : me?.stakedRaw;
  const tooBig = Boolean(raw && max !== undefined && raw > max);
  const busy = state.status === "wallet" || state.status === "pending";
  const ready = me ? me.readyAt <= now : false;

  const go = async () => {
    if (!raw || !address) return;
    const steps: { label: string; send: (w: WalletClient) => Promise<`0x${string}`> }[] = [];
    if (tab === "stake") {
      if ((me?.allowStake ?? 0n) < raw)
        steps.push({ label: "Approve AURE", send: (w) => w.writeContract({ address: ADDR.aure!, abi: aureAbi, functionName: "approve", args: [ADDR.staking!, raw], account: address, chain: w.chain }) });
      steps.push({ label: "Stake", send: (w) => w.writeContract({ address: ADDR.staking!, abi: stakingAbi, functionName: "stake", args: [raw], account: address, chain: w.chain }) });
    } else {
      steps.push({ label: "Start cooldown", send: (w) => w.writeContract({ address: ADDR.staking!, abi: stakingAbi, functionName: "startCooldown", args: [raw], account: address, chain: w.chain }) });
    }
    if (await run(steps)) setText("");
  };
  const call = (label: string, functionName: "withdraw" | "claim" | "harvest") =>
    run([{ label, send: (w) => w.writeContract({ address: ADDR.staking!, abi: stakingAbi, functionName, args: [], account: address!, chain: w.chain }) }]);
  const claimRent = () =>
    run([{ label: "Claim rent", send: (w) => w.writeContract({ address: ADDR.aure!, abi: aureAbi, functionName: "claimIncome", args: [address!], account: address!, chain: w.chain }) }]);

  return (
    <div>
      <PageHead title="Stake & Yield" sub="Stake AURE for a boosted share of rent, a share of fees, and a vote." />
      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <div className="panel panel-accent p-7">
            <div className="flex items-center gap-3">
              <Icon name="stake" className="text-accent" />
              <span className="text-[0.82rem] font-semibold tracking-[0.14em] uppercase">stAURE yield</span>
            </div>
            <div className="serif mt-4 text-[5.2rem] leading-none text-accent">
              {total != null ? <CountUp value={total * 100} format={(n) => pct(n)} /> : "—"}
              {total != null && <span className="ml-3 text-3xl text-accent-2">APR</span>}
            </div>
            <p className="mt-4 max-w-md text-sm text-soft">
              {total != null
                ? "Rent yield over the last year plus what is streaming to stakers now. It moves with the rent the buildings actually pay."
                : "Shown once rent has been paid. It is worked out only from payments already made."}
            </p>
            <div className="mt-6 grid gap-4 border-t border-edge pt-5 sm:grid-cols-2">
              <div>
                <div className="label">Rent yield (all holders)</div>
                <div className="num mt-1 text-xl">{base != null ? pct(base * 100) : "—"}</div>
              </div>
              <div>
                <div className="label">Staker stream now</div>
                <div className="num mt-1 text-xl">{stream != null ? pct(stream * 100) : "—"}</div>
              </div>
            </div>
          </div>

          <div className="panel p-7">
            <PanelTitle title="Your staked balance" />
            <div className="serif text-5xl">
              {me ? amount(me.staked) : "—"} <span className="text-2xl text-accent-2">stAURE</span>
            </div>
            {me && nav > 0 && <div className="mt-1 text-sm text-mute">≈ {usd(me.staked * nav)}</div>}
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-edge pt-5 sm:grid-cols-4">
              <Mini icon="overview" k="Share of pool" v={me ? pct(share * 100) : "—"} />
              <Mini icon="vote" k="Votes" v={me ? amount(me.votes, 0) : "—"} />
              <Mini icon="clock" k="Cooldown" v="7 days" />
              <Mini icon="coins" k="Paid in" v="USDT0" />
            </div>
          </div>

          <div className="panel p-7">
            <PanelTitle title="Monthly rent at today's rates" sub="Your staked AURE × NAV × the yield above, divided by 12. Changes as rent changes." />
            <div className="serif text-5xl text-accent-2">{monthly != null ? usd(monthly) : "—"}</div>
            <div className="mt-5 divide-y divide-edge border-t border-edge">
              <Row k="Streaming to stakers now" v={p ? `${usd(p.streamRate * 30 * 86400)} / 30 days` : "—"} />
              <Row k="Stream runs until" v={p && p.streamEnd > now ? `${duration(p.streamEnd - now)} from now` : "Nothing streaming"} />
              <Row k="Total ever streamed" v={p ? usd(p.totalStreamed) : "—"} />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="panel p-7">
            <div className="mb-6 inline-flex gap-1 rounded-xl border border-edge p-1">
              <button className="tab" data-on={tab === "stake"} onClick={() => (setTab("stake"), setText(""))}>
                Stake
              </button>
              <button className="tab" data-on={tab === "unstake"} onClick={() => (setTab("unstake"), setText(""))}>
                Unstake
              </button>
            </div>
            <div className="label mb-3">Amount</div>
            <AmountInput
              value={text}
              onChange={setText}
              token={tab === "stake" ? "AURE" : "stAURE"}
              balance={me ? amount(tab === "stake" ? me.aure : me.staked, 4) : undefined}
              onMax={max !== undefined ? () => setText(String(Number(max) / 1e18)) : undefined}
            />
            <div className="mt-6">
              {!address ? (
                <Connect />
              ) : (
                <button className="btn btn-accent w-full !py-4 text-base" disabled={!raw || tooBig || busy} onClick={go}>
                  {busy ? "Working…" : tooBig ? "Amount too high" : tab === "stake" ? "Stake AURE" : "Start 7-day cooldown"} <Icon name="arrow" size={17} />
                </button>
              )}
            </div>
            {tab === "unstake" && <p className="mt-3 text-xs text-mute">AURE in cooldown earns nothing and has no votes. After 7 days you can withdraw it.</p>}
            {me && me.cooling > 0 && (
              <div className="mt-5 flex items-center justify-between rounded-lg border border-edge px-4 py-3 text-sm">
                <span>
                  <span className="num text-accent-2">{amount(me.cooling, 4)} AURE</span>{" "}
                  <span className="text-mute">{ready ? "ready" : `ready in ${duration(me.readyAt - now)}`}</span>
                </span>
                <button className="btn btn-ghost !px-3 !py-1.5 text-xs" disabled={!ready || busy} onClick={() => call("Withdraw", "withdraw")}>
                  Withdraw
                </button>
              </div>
            )}
            <TxNote state={state} />
          </div>

          <div className="panel p-7">
            <PanelTitle title="Your rewards" sub="Both paid in USDT0" />
            <div className="flex items-center justify-between gap-3 border-b border-edge pb-4">
              <div>
                <div className="label">Staking rewards</div>
                <div className="serif mt-1 text-3xl text-accent-2">{usd(me?.earned ?? 0)}</div>
              </div>
              <button className="btn btn-accent" disabled={!me?.earned || busy} onClick={() => call("Claim rewards", "claim")}>
                Claim
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 pt-4">
              <div>
                <div className="label">Rent on unstaked AURE</div>
                <div className="serif mt-1 text-3xl text-accent-2">{usd(me?.income ?? 0)}</div>
              </div>
              <button className="btn btn-ghost" disabled={!me?.income || busy} onClick={claimRent}>
                Claim
              </button>
            </div>
          </div>

          <div className="panel flex items-center gap-4 p-6">
            <RingIcon name="building" />
            <div className="flex-1 text-sm text-soft">
              Staked AURE keeps earning its own rent. Anyone can move it into the staker stream; it happens automatically with each payment too.
            </div>
            <button className="btn btn-ghost" disabled={busy || !address} onClick={() => call("Collect staked rent", "harvest")}>
              Collect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Mini({ icon, k, v }: { icon: string; k: string; v: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-mute">
        <Icon name={icon} size={14} className="text-accent" /> {k}
      </div>
      <div className="num mt-1.5 text-base">{v}</div>
    </div>
  );
}
