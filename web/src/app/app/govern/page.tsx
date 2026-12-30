"use client";

import { useCallback, useEffect, useState } from "react";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { Connect } from "@/components/Connect";
import { Icon, RingIcon } from "@/components/Icon";
import { Reveal } from "@/components/Motion";
import { PageHead } from "@/components/Shell";
import { Empty, PanelTitle, Row, TxNote } from "@/components/ui";
import { governorAbi, routerAbi } from "@/lib/abi";
import { ADDR, explorerAddress } from "@/lib/config";
import { useNow } from "@/lib/data";
import { amount, date, duration, short } from "@/lib/format";
import { loadGovernance, passing, type Governance, type Proposal } from "@/lib/governance";
import { useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

/** Whole days read as "2 days"; anything else as the usual "1d 4h". */
const span = (s: number) => (s > 0 && s % 86400 === 0 ? `${s / 86400} day${s === 86400 ? "" : "s"}` : duration(s));

const STATE_STYLE: Record<string, string> = {
  Pending: "border-edge-2 text-soft",
  Active: "border-accent/60 text-accent",
  Succeeded: "border-up/60 text-up",
  Queued: "border-accent/60 text-accent-2",
  Executed: "border-up/60 text-up",
  Defeated: "border-down/60 text-down",
  Canceled: "border-edge-2 text-mute",
  Expired: "border-edge-2 text-mute",
};

export default function Govern() {
  const { address } = useWallet();
  const [g, setG] = useState<Governance | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setG(await loadGovernance(address));
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [address]);

  useEffect(() => {
    reload();
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [reload]);

  return (
    <div>
      <PageHead title="Govern" sub="Staked AURE votes on the parts of Aurelian the timelock controls." />
      {g === null && (
        <div className="panel">
          <Empty icon="vote" title="Governance isn't deployed yet">The governor and timelock appear here once they are on Ink.</Empty>
        </div>
      )}
      {g === undefined && !err && <div className="panel p-8 text-soft">Reading governance from Ink…</div>}
      {err && g === undefined && <div className="panel p-8 text-down">Couldn&apos;t read governance: {err}</div>}
      {g && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
            <ControlPanel g={g} />
            <YourVotes g={g} />
          </div>
          <Proposals g={g} reload={reload} />
          <Propose g={g} reload={reload} />
        </div>
      )}
    </div>
  );
}

function ControlPanel({ g }: { g: Governance }) {
  return (
    <Reveal className="panel p-7">
      <PanelTitle title="What votes control" sub="Read live from each contract's owner" />
      <div className="mt-4 divide-y divide-edge border-y border-edge">
        {g.control.map((c) => (
          <div key={c.name} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0">
              <div className="font-semibold">{c.name}</div>
              <div className="text-xs text-mute">{c.what}</div>
            </div>
            <div className="shrink-0 text-right">
              <span className={`rounded-full border px-2.5 py-1 text-[0.7rem] tracking-[0.08em] uppercase ${c.byVote ? "border-accent/60 text-accent" : "border-edge-2 text-soft"}`}>
                {c.byVote ? "Stakers, by vote" : "Team wallet"}
              </span>
              {c.owner && (
                <a href={explorerAddress(c.owner)} target="_blank" rel="noreferrer" className="num mt-1.5 block text-xs text-mute hover:text-accent">
                  {short(c.owner)}
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-mute">
        A contract run by the timelock changes only when a proposal passes and waits out the timelock. The others are run by the team wallet for day-to-day work such as listing
        a property; every change they make is still public on Ink.
      </p>
    </Reveal>
  );
}

function YourVotes({ g }: { g: Governance }) {
  const { address } = useWallet();
  return (
    <Reveal delay={0.05} className="panel p-7">
      <PanelTitle title="Your votes" sub="1 staked AURE = 1 vote" />
      <div className="mt-4">
        {address ? (
          <div className="serif text-4xl">
            {amount(g.myVotes ?? 0)} <span className="text-xl text-accent">votes</span>
          </div>
        ) : (
          <Connect />
        )}
      </div>
      <div className="mt-5 divide-y divide-edge border-y border-edge">
        <Row k="To make a proposal" v={`${amount(g.threshold, 0)} staked AURE`} />
        <Row k="Voting opens" v={`${span(g.votingDelay)} after the proposal`} />
        <Row k="Voting lasts" v={span(g.votingPeriod)} />
        <Row k="Quorum" v="5% of staked AURE, For + Abstain" />
        <Row k="Timelock after passing" v={span(g.timelockDelay)} />
        <Row k="AURE staked now" v={amount(g.staked)} />
      </div>
      <p className="mt-4 text-xs leading-relaxed text-mute">Votes count from the moment voting opens, so stake before then. AURE in cooldown has no votes.</p>
    </Reveal>
  );
}

function Proposals({ g, reload }: { g: Governance; reload: () => Promise<void> }) {
  return (
    <Reveal className="panel p-7">
      <PanelTitle title="Proposals" sub="Newest first" />
      {g.proposals.length === 0 ? (
        <Empty icon="vote" title="No proposals yet">Anyone with {amount(g.threshold, 0)} staked AURE can make one below.</Empty>
      ) : (
        <div className="mt-4 space-y-4">
          {g.proposals.map((p) => (
            <ProposalCard key={p.id.toString()} p={p} reload={reload} />
          ))}
        </div>
      )}
    </Reveal>
  );
}

function ProposalCard({ p, reload }: { p: Proposal; reload: () => Promise<void> }) {
  const { address } = useWallet();
  const now = useNow(5_000);
  const { state, run } = useTx();
  const total = p.forVotes + p.againstVotes + p.abstainVotes;
  const bar = (v: number) => (total > 0 ? `${(v / total) * 100}%` : "0%");
  const call = (label: string, fn: "queue" | "execute") =>
    run([{ label, send: (w) => w.writeContract({ address: ADDR.governor!, abi: governorAbi, functionName: fn, args: [p.id], account: address!, chain: w.chain }) }]).then(reload);
  const vote = (support: 0 | 1 | 2) =>
    run([
      {
        label: ["Vote against", "Vote for", "Abstain"][support],
        send: (w) => w.writeContract({ address: ADDR.governor!, abi: governorAbi, functionName: "castVote", args: [p.id, support], account: address!, chain: w.chain }),
      },
    ]).then(reload);
  const busy = state.status === "wallet" || state.status === "pending";

  return (
    <div className="rounded-xl border border-edge p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-mute">Proposal {p.index + 1}</div>
          <div className="serif mt-0.5 text-2xl">{p.title ?? "Proposal"}</div>
          <div className="mt-1 text-xs text-mute">
            by{" "}
            <a href={explorerAddress(p.proposer)} target="_blank" rel="noreferrer" className="num hover:text-accent">
              {short(p.proposer)}
            </a>
          </div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[0.72rem] font-semibold tracking-[0.12em] uppercase ${STATE_STYLE[p.state]}`}>{p.state}</span>
      </div>
      {p.body && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-soft">{p.body}</p>}
      <div className="mt-4">
        <div className="label mb-2">If it passes</div>
        <ul className="space-y-1.5 text-sm">
          {p.actions.map((a, i) => (
            <li key={i} className="flex gap-2">
              <Icon name="check" size={15} className="mt-0.5 shrink-0 text-accent" />
              <span className="break-all">{a.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 space-y-2 text-sm">
        {(
          [
            ["For", p.forVotes, "bg-up"],
            ["Against", p.againstVotes, "bg-down"],
            ["Abstain", p.abstainVotes, "bg-edge-2"],
          ] as const
        ).map(([k, v, c]) => (
          <div key={k}>
            <div className="flex justify-between text-xs">
              <span className="text-soft">{k}</span>
              <span className="num">{amount(v)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div className={`h-full ${c}`} style={{ width: bar(v) }} />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap justify-between gap-2 pt-1 text-xs text-mute">
          <span>
            {p.quorum === null
              ? "Quorum is set when voting opens"
              : p.forVotes + p.abstainVotes >= p.quorum
                ? `Quorum reached (${amount(p.quorum)} needed)`
                : `Quorum: ${amount(p.forVotes + p.abstainVotes)} of ${amount(p.quorum)} needed`}
            {p.state === "Active" && (passing(p) ? " · passing" : " · not passing yet")}
          </span>
          <span>
            {p.state === "Pending" && `Voting opens ${date(p.start)} (in ${duration(p.start - now)})`}
            {p.state === "Active" && `Voting closes ${date(p.end)} (in ${duration(p.end - now)})`}
            {p.state === "Queued" && (p.eta > now ? `Can run ${date(p.eta)} (in ${duration(p.eta - now)})` : "Ready to run")}
            {!["Pending", "Active", "Queued"].includes(p.state) && `Voting closed ${date(p.end)}`}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {p.state === "Active" &&
          (address ? (
            p.voted ? (
              <span className="text-sm text-up">You voted on this proposal.</span>
            ) : (
              <>
                <button className="btn btn-accent !py-2" disabled={busy} onClick={() => vote(1)}>
                  Vote for
                </button>
                <button className="btn btn-line !py-2" disabled={busy} onClick={() => vote(0)}>
                  Vote against
                </button>
                <button className="btn btn-ghost !py-2" disabled={busy} onClick={() => vote(2)}>
                  Abstain
                </button>
              </>
            )
          ) : (
            <Connect />
          ))}
        {p.state === "Succeeded" && address && (
          <button className="btn btn-accent !py-2" disabled={busy} onClick={() => call("Queue in the timelock", "queue")}>
            Queue in the timelock
          </button>
        )}
        {p.state === "Queued" && address && (
          <button className="btn btn-accent !py-2" disabled={busy || p.eta > now} onClick={() => call("Run proposal", "execute")}>
            Run proposal
          </button>
        )}
      </div>
      <TxNote state={state} />
    </div>
  );
}

type Kind = "fee" | "treasury" | "payer";

function Propose({ g, reload }: { g: Governance; reload: () => Promise<void> }) {
  const { address } = useWallet();
  const { state, run } = useTx();
  const [kind, setKind] = useState<Kind>("fee");
  const [fee, setFee] = useState("");
  const [who, setWho] = useState("");
  const [allow, setAllow] = useState(true);
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");

  const routerByVote = g.control.find((c) => c.name === "Rent router")?.byVote ?? false;
  const feeBps = Math.round(Number(fee.replace(",", ".")) * 100);
  const feeOk = fee.trim() !== "" && Number.isFinite(feeBps) && feeBps >= 0 && feeBps <= 2000;
  const whoOk = isAddress(who.trim());
  const valid = title.trim().length > 3 && (kind === "fee" ? feeOk : whoOk);
  const enough = (g.myVotes ?? 0) >= g.threshold;
  const busy = state.status === "wallet" || state.status === "pending";

  const calldata = (): { fn: "setManagementFee" | "setTreasury" | "setPayer"; args: readonly unknown[] } =>
    kind === "fee"
      ? { fn: "setManagementFee", args: [BigInt(feeBps)] }
      : kind === "treasury"
        ? { fn: "setTreasury", args: [getAddress(who.trim())] }
        : { fn: "setPayer", args: [getAddress(who.trim()), allow] };

  const submit = async () => {
    if (!valid || !address || !ADDR.router) return;
    const { encodeFunctionData } = await import("viem");
    const c = calldata();
    const data = encodeFunctionData({ abi: routerAbi, functionName: c.fn, args: c.args as never }) as Hex;
    const description = `# ${title.trim()}${why.trim() ? `\n\n${why.trim()}` : ""}`;
    const ok = await run([
      {
        label: "Submit proposal",
        send: (w) =>
          w.writeContract({
            address: ADDR.governor!,
            abi: governorAbi,
            functionName: "propose",
            args: [[ADDR.router as Address], [0n], [data], description],
            account: address,
            chain: w.chain,
          }),
      },
    ]);
    if (ok) {
      setTitle("");
      setWhy("");
      await reload();
    }
  };

  return (
    <Reveal className="panel p-7">
      <PanelTitle title="Make a proposal" sub={`Needs ${amount(g.threshold, 0)} staked AURE`} />
      {!routerByVote ? (
        <p className="mt-4 text-sm text-soft">The rent router isn&apos;t run by the timelock yet, so there is nothing a proposal could change.</p>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["fee", "Management fee"],
                  ["treasury", "Fee recipient"],
                  ["payer", "Rent payer"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} className={`btn !py-2 ${kind === k ? "btn-line" : "btn-ghost"}`} onClick={() => setKind(k)}>
                  {label}
                </button>
              ))}
            </div>
            {kind === "fee" && (
              <label className="block text-sm">
                <span className="text-mute">New fee, % of each rent payment (0 to 20)</span>
                <input className="field mt-1.5 w-full px-4 py-3" inputMode="decimal" placeholder="e.g. 2" value={fee} onChange={(e) => setFee(e.target.value.replace(/[^0-9.,]/g, ""))} />
              </label>
            )}
            {kind !== "fee" && (
              <label className="block text-sm">
                <span className="text-mute">{kind === "treasury" ? "Address that receives the management fee" : "Wallet that sends rent"}</span>
                <input className="field num mt-1.5 w-full px-4 py-3" placeholder="0x…" value={who} onChange={(e) => setWho(e.target.value.trim())} />
              </label>
            )}
            {kind === "payer" && (
              <div className="flex gap-2">
                <button className={`btn !py-2 ${allow ? "btn-line" : "btn-ghost"}`} onClick={() => setAllow(true)}>
                  Allow
                </button>
                <button className={`btn !py-2 ${!allow ? "btn-line" : "btn-ghost"}`} onClick={() => setAllow(false)}>
                  Remove
                </button>
              </div>
            )}
          </div>
          <div className="space-y-4">
            <label className="block text-sm">
              <span className="text-mute">Title</span>
              <input className="field mt-1.5 w-full px-4 py-3" maxLength={120} placeholder="e.g. Set the management fee to 2%" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="text-mute">Why (optional)</span>
              <textarea className="field mt-1.5 h-28 w-full px-4 py-3" maxLength={4000} value={why} onChange={(e) => setWhy(e.target.value)} />
            </label>
            {!address ? (
              <Connect />
            ) : (
              <button className="btn btn-accent w-full" disabled={!valid || !enough || busy} onClick={submit}>
                Submit proposal
              </button>
            )}
            {address && !enough && <p className="text-xs text-mute">You have {amount(g.myVotes ?? 0)} votes; a proposal needs {amount(g.threshold, 0)}.</p>}
            <TxNote state={state} />
          </div>
        </div>
      )}
      <div className="mt-5 flex items-center gap-3 rounded-lg border border-edge px-4 py-3 text-xs text-mute">
        <RingIcon name="clock" size={34} />
        Voting opens {span(g.votingDelay)} after a proposal and lasts {span(g.votingPeriod)}. If it passes, anyone queues it, and after {span(g.timelockDelay)} anyone can
        run it.
      </div>
    </Reveal>
  );
}
