import { decodeFunctionData, formatUnits, getAddress, keccak256, toBytes, type Address, type Hex } from "viem";
import { governorAbi, ownableAbi, routerAbi, stakingAbi, timelockAbi } from "./abi";
import { client } from "./chain";
import { ADDR } from "./config";
import dep from "./deployment.json";

/** Governance as read from Ink: the governor keeps its proposals on-chain (GovernorStorage), so they are
 *  listed without searching logs. Only the description text lives in the ProposalCreated event; it is
 *  looked up in the one block the proposal was created in. */

export const STATES = ["Pending", "Active", "Canceled", "Defeated", "Succeeded", "Queued", "Expired", "Executed"] as const;
export type ProposalStateName = (typeof STATES)[number];

export type Action = { target: Address; value: bigint; calldata: Hex; text: string };
export type Proposal = {
  index: number;
  id: bigint;
  state: ProposalStateName;
  proposer: Address;
  actions: Action[];
  descriptionHash: Hex;
  title: string | null; // null until the description is found
  body: string;
  start: number; // voting opens (unix seconds)
  end: number; // voting closes
  eta: number; // when a queued proposal may run; 0 otherwise
  forVotes: number;
  againstVotes: number;
  abstainVotes: number;
  quorum: number | null; // known once voting has started
  voted: boolean | null; // for the connected wallet
};
export type Control = { name: string; what: string; address: Address; owner: Address | null; byVote: boolean };
export type Governance = {
  threshold: number;
  votingDelay: number;
  votingPeriod: number;
  timelockDelay: number;
  staked: number;
  myVotes: number | null;
  control: Control[];
  proposals: Proposal[];
};

const n18 = (x: bigint) => Number(formatUnits(x, 18));
type Res = { status: "success" | "failure"; result?: unknown };
/** One multicall over calls to different contracts; each call may fail on its own (e.g. quorum before voting opens). */
const tryMany = (calls: unknown[]): Promise<Res[]> => client.multicall({ allowFailure: true, contracts: calls as never }) as Promise<Res[]>;
const DEPLOY_BLOCK = BigInt((dep as { deployBlock?: number }).deployBlock ?? 0);
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Plain-language summary of one call the proposal would make. */
export function describeAction(target: Address, calldata: Hex): string {
  const t = getAddress(target);
  if (ADDR.router && t === ADDR.router) {
    try {
      const d = decodeFunctionData({ abi: routerAbi, data: calldata });
      if (d.functionName === "setManagementFee") return `Set the management fee to ${(Number(d.args[0]) / 100).toFixed(2)}% of rent`;
      if (d.functionName === "setTreasury") return `Send management fees to ${d.args[0]}`;
      if (d.functionName === "setPayer") return `${d.args[1] ? "Allow" : "Stop"} ${d.args[0]} ${d.args[1] ? "to send" : "sending"} rent`;
    } catch {
      /* not a known router call */
    }
  }
  if (ADDR.timelock && t === ADDR.timelock) {
    try {
      const d = decodeFunctionData({ abi: timelockAbi, data: calldata });
      if (d.functionName === "updateDelay") return `Change the timelock delay to ${Number(d.args[0]) / 86400} days`;
    } catch {
      /* not a known timelock call */
    }
  }
  return `Call ${short(t)} with data ${calldata.slice(0, 10)}…`;
}

/** "# Title\n\nbody" → title and body; anything else: first line as title. */
export function splitDescription(d: string): { title: string; body: string } {
  const text = d.trim();
  const [first, ...rest] = text.split("\n");
  return { title: first.replace(/^#+\s*/, "").trim() || "Untitled proposal", body: rest.join("\n").trim() };
}

const found = new Map<string, string>(); // proposalId → description

/** Finds the block whose timestamp is `ts`: Ink makes one block a second, so a guess from the latest block
 *  is usually exact; otherwise a binary search on timestamps. */
async function blockAt(ts: number, latest: { number: bigint; timestamp: bigint }): Promise<bigint> {
  const guess = latest.number - (latest.timestamp - BigInt(ts));
  if (guess > 0n) {
    const b = await client.getBlock({ blockNumber: guess });
    if (Number(b.timestamp) === ts) return guess;
  }
  let lo = DEPLOY_BLOCK, hi = latest.number;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    const b = await client.getBlock({ blockNumber: mid });
    if (Number(b.timestamp) < ts) lo = mid + 1n;
    else hi = mid;
  }
  return lo;
}

async function findDescription(id: bigint, created: number, hash: Hex, latest: { number: bigint; timestamp: bigint }): Promise<string | null> {
  const key = id.toString();
  if (found.has(key)) return found.get(key)!;
  if (!ADDR.governor) return null;
  try {
    const at = await blockAt(created, latest);
    const logs = await client.getContractEvents({
      address: ADDR.governor,
      abi: governorAbi,
      eventName: "ProposalCreated",
      fromBlock: at > 5n ? at - 5n : 0n,
      toBlock: at + 5n,
    });
    for (const l of logs) {
      const d = l.args.description;
      if (l.args.proposalId === id && d !== undefined && keccak256(toBytes(d)) === hash) {
        found.set(key, d);
        return d;
      }
    }
  } catch {
    /* the description stays unknown; the actions are still shown */
  }
  return null;
}

export async function loadGovernance(user: Address | null): Promise<Governance | null> {
  const { governor, timelock, staking, router, registry, oracle, drop } = ADDR;
  if (!governor || !timelock || !staking) return null;

  const owners = [
    { name: "Rent router", what: "Management fee (max 20%), where fees go, who may send rent", address: router },
    { name: "Property registry", what: "Listing properties, naming attesters", address: registry },
    { name: "Valuation oracle", what: "Naming valuers, large valuation moves", address: oracle },
    { name: "Rewards drop", what: "Publishing AURE reward drops", address: drop },
  ].filter((x): x is { name: string; what: string; address: Address } => Boolean(x.address));

  const base = await tryMany([
      { address: governor, abi: governorAbi, functionName: "proposalCount" },
      { address: governor, abi: governorAbi, functionName: "proposalThreshold" },
      { address: governor, abi: governorAbi, functionName: "votingDelay" },
      { address: governor, abi: governorAbi, functionName: "votingPeriod" },
      { address: timelock, abi: timelockAbi, functionName: "getMinDelay" },
      { address: staking, abi: stakingAbi, functionName: "totalSupply" },
      ...owners.map((o) => ({ address: o.address, abi: ownableAbi, functionName: "owner" as const })),
      ...(user ? [{ address: staking, abi: stakingAbi, functionName: "getVotes" as const, args: [user] as const }] : []),
  ]);
  const val = <T,>(i: number) => (base[i].status === "success" ? (base[i].result as T) : undefined);
  const count = Number(val<bigint>(0) ?? 0n);
  const control: Control[] = owners.map((o, i) => {
    const owner = val<Address>(6 + i) ?? null;
    return { ...o, owner, byVote: owner !== null && getAddress(owner) === getAddress(timelock) };
  });
  const myVotes = user ? n18(val<bigint>(6 + owners.length) ?? 0n) : null;
  const votingDelay = Number(val<bigint>(2) ?? 0n);

  // newest first, at most the last 25
  const indexes = Array.from({ length: Math.min(count, 25) }, (_, k) => count - 1 - k);
  const details = indexes.length
    ? await client.multicall({
        allowFailure: false,
        contracts: indexes.map((i) => ({ address: governor, abi: governorAbi, functionName: "proposalDetailsAt" as const, args: [BigInt(i)] as const })),
      })
    : [];
  const ids = details.map((d) => d[0]);
  const per = ids.length
    ? await tryMany(
        ids.flatMap((id) => [
          { address: governor, abi: governorAbi, functionName: "state" as const, args: [id] as const },
          { address: governor, abi: governorAbi, functionName: "proposalVotes" as const, args: [id] as const },
          { address: governor, abi: governorAbi, functionName: "proposalSnapshot" as const, args: [id] as const },
          { address: governor, abi: governorAbi, functionName: "proposalDeadline" as const, args: [id] as const },
          { address: governor, abi: governorAbi, functionName: "proposalProposer" as const, args: [id] as const },
          { address: governor, abi: governorAbi, functionName: "proposalEta" as const, args: [id] as const },
          ...(user ? [{ address: governor, abi: governorAbi, functionName: "hasVoted" as const, args: [id, user] as const }] : []),
        ]),
      )
    : [];
  const stride = user ? 7 : 6;
  const snapshots = ids.map((_, k) => (per[k * stride + 2].status === "success" ? (per[k * stride + 2].result as bigint) : 0n));
  const latest = await client.getBlock();
  const quorums = ids.length ? await tryMany(snapshots.map((s) => ({ address: governor, abi: governorAbi, functionName: "quorum" as const, args: [s] as const }))) : [];

  const proposals: Proposal[] = await Promise.all(
    ids.map(async (id, k) => {
      const r = (j: number) => per[k * stride + j];
      const [, targets, values, calldatas, descriptionHash] = details[k];
      const start = Number(snapshots[k]);
      const votes = r(1).status === "success" ? (r(1).result as readonly [bigint, bigint, bigint]) : ([0n, 0n, 0n] as const);
      const desc = await findDescription(id, start - votingDelay, descriptionHash, latest);
      const { title, body } = desc !== null ? splitDescription(desc) : { title: null, body: "" };
      return {
        index: indexes[k],
        id,
        state: STATES[Number(r(0).status === "success" ? r(0).result : 0)],
        proposer: (r(4).status === "success" ? r(4).result : "0x0000000000000000000000000000000000000000") as Address,
        actions: targets.map((t, j) => ({ target: t, value: values[j], calldata: calldatas[j], text: describeAction(t, calldatas[j]) })),
        descriptionHash,
        title,
        body,
        start,
        end: Number(r(3).status === "success" ? r(3).result : 0n),
        eta: Number(r(5).status === "success" ? r(5).result : 0n),
        againstVotes: n18(votes[0]),
        forVotes: n18(votes[1]),
        abstainVotes: n18(votes[2]),
        quorum: quorums[k]?.status === "success" ? n18(quorums[k].result as bigint) : null,
        voted: user ? (r(6).status === "success" ? Boolean(r(6).result) : null) : null,
      };
    }),
  );

  return {
    threshold: n18(val<bigint>(1) ?? 0n),
    votingDelay,
    votingPeriod: Number(val<bigint>(3) ?? 0n),
    timelockDelay: Number(val<bigint>(4) ?? 0n),
    staked: n18(val<bigint>(5) ?? 0n),
    myVotes,
    control,
    proposals,
  };
}

/** A proposal passes if more For than Against and For + Abstain reach the quorum. */
export function passing(p: Pick<Proposal, "forVotes" | "againstVotes" | "abstainVotes" | "quorum">): boolean {
  return p.forVotes > p.againstVotes && p.quorum !== null && p.forVotes + p.abstainVotes >= p.quorum;
}
