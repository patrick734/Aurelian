import type { Abi, Address } from "viem";
import { erc20Abi, oracleAbi, registryAbi, routerAbi, stakingAbi } from "./abi";
import { client } from "./chain";
import { ADDR } from "./config";

/** Everything public about Aurelian, read from Ink in a few batched calls. Parts whose contracts aren't
 *  deployed yet (before the hookit.fun launch) come back empty. */
export type NavEntry = { nav: number; time: number; reportHash: string; reportURI: string; by: Address; byName: string };
export type Report = {
  periodStart: number;
  periodEnd: number;
  time: number;
  occupancy: number; // 0..1
  valuation: number; // USD
  grossRent: number;
  expenses: number;
  attester: Address;
  attesterName: string;
  reportHash: string;
  reportURI: string;
};
export type Property = {
  id: number;
  name: string;
  location: string;
  kind: "Residential" | "Commercial" | "Industrial" | "Mixed-use";
  docsURI: string;
  docsHash: string;
  imageURI: string;
  listedAt: number;
  soldAt: number;
  reports: Report[];
};
export type Distribution = {
  index: number;
  time: number;
  periodStart: number;
  periodEnd: number;
  amount: number;
  managementFee: number;
  toStakers: number;
};
export type Protocol = {
  readAt: number;
  block: bigint;
  aureSupply: number | null; // null until $AURE has launched
  nav: NavEntry | null; // the latest valuation of the whole portfolio, in USD
  navHistory: NavEntry[];
  navFresh: boolean;
  navMaxAge: number;
  staked: number;
  cooling: number;
  streamRate: number; // USDT0 per second
  streamEnd: number;
  totalStreamed: number;
  managementBps: number;
  distributions: Distribution[];
  properties: Property[];
};

const KINDS = ["Residential", "Commercial", "Industrial", "Mixed-use"] as const;
const n6 = (v: bigint) => Number(v) / 1e6;
const n18 = (v: bigint) => Number(v) / 1e18;
const HISTORY = 60; // NAV points and rent payments to load
const MAX_PROPERTIES = 100;
const MAX_REPORTS = 24; // per property

export async function loadProtocol(): Promise<Protocol> {
  const { aure, oracle, registry, staking, router } = ADDR;
  const c = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) =>
    ({ address, abi, functionName, args }) as const;
  const many = async (calls: ReturnType<typeof c>[]) => (calls.length ? ((await client.multicall({ allowFailure: false, contracts: calls })) as unknown[]) : []);
  const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
  const hasStaking = Boolean(staking && router);

  const [block, base, oracleBase, stakingBase, supply] = await Promise.all([
    client.getBlockNumber(),
    many([c(registry!, registryAbi, "propertyCount")]),
    oracle ? many([c(oracle, oracleAbi, "count"), c(oracle, oracleAbi, "isFresh"), c(oracle, oracleAbi, "maxAge")]) : Promise.resolve([]),
    hasStaking
      ? many([
          c(staking!, stakingAbi, "totalSupply"),
          c(staking!, stakingAbi, "cooling"),
          c(staking!, stakingAbi, "rate"),
          c(staking!, stakingAbi, "streamEnd"),
          c(staking!, stakingAbi, "totalStreamed"),
          c(router!, routerAbi, "managementBps"),
          c(router!, routerAbi, "distributionCount"),
        ])
      : Promise.resolve([]),
    aure ? client.readContract({ address: aure, abi: erc20Abi, functionName: "totalSupply" }) : Promise.resolve(null),
  ]);
  const propCount = Math.min(Number(base[0] as bigint), MAX_PROPERTIES);
  const navCount = oracle ? Number(oracleBase[0] as bigint) : 0;
  const distCount = hasStaking ? Number(stakingBase[6] as bigint) : 0;

  const [navRaw, distRaw, propRaw, repCounts] = await Promise.all([
    many(range(Math.max(0, navCount - HISTORY), navCount).map((i) => c(oracle!, oracleAbi, "entry", [BigInt(i)]))),
    many(range(Math.max(0, distCount - HISTORY), distCount).map((i) => c(router!, routerAbi, "distribution", [BigInt(i)]))),
    many(range(0, propCount).map((i) => c(registry!, registryAbi, "property", [BigInt(i)]))),
    many(range(0, propCount).map((i) => c(registry!, registryAbi, "reportCount", [BigInt(i)]))),
  ]);

  const reportCalls = (repCounts as bigint[]).flatMap((cnt, id) =>
    range(Math.max(0, Number(cnt) - MAX_REPORTS), Number(cnt)).map((i) => ({ id, call: c(registry!, registryAbi, "report", [BigInt(id), BigInt(i)]) })),
  );
  const repRaw = await many(reportCalls.map((r) => r.call));
  const attesterAddrs = [...new Set((repRaw as { attester: Address }[]).map((r) => r.attester))];
  const valuerAddrs = [...new Set((navRaw as { by: Address }[]).map((r) => r.by))];
  const names = (await many(attesterAddrs.map((a) => c(registry!, registryAbi, "attesters", [a])))) as string[];
  const nameOf = new Map(attesterAddrs.map((a, i) => [a, names[i]]));
  const vNames = (await many(valuerAddrs.map((a) => c(oracle!, oracleAbi, "valuers", [a])))) as string[];
  const valuerName = new Map(valuerAddrs.map((a, i) => [a, vNames[i]]));

  type RawNav = { nav: bigint; time: bigint; reportHash: string; reportURI: string; by: Address };
  const navHistory: NavEntry[] = (navRaw as RawNav[]).map((e) => ({ nav: n18(e.nav), time: Number(e.time), reportHash: e.reportHash, reportURI: e.reportURI, by: e.by, byName: valuerName.get(e.by) || "" }));

  type RawDist = { time: bigint; periodStart: bigint; periodEnd: bigint; amount: bigint; managementFee: bigint; toStakers: bigint };
  const firstDist = Math.max(0, distCount - HISTORY);
  const distributions: Distribution[] = (distRaw as RawDist[]).map((d, i) => ({
    index: firstDist + i,
    time: Number(d.time),
    periodStart: Number(d.periodStart),
    periodEnd: Number(d.periodEnd),
    amount: n6(d.amount),
    managementFee: n6(d.managementFee),
    toStakers: n6(d.toStakers),
  }));

  type RawReport = {
    periodStart: bigint; periodEnd: bigint; time: bigint; occupancyBps: number; valuation: bigint; grossRent: bigint; expenses: bigint;
    attester: Address; reportHash: string; reportURI: string;
  };
  const reportsBy = new Map<number, Report[]>();
  (repRaw as RawReport[]).forEach((r, i) => {
    const id = reportCalls[i].id;
    const list = reportsBy.get(id) ?? [];
    list.push({
      periodStart: Number(r.periodStart),
      periodEnd: Number(r.periodEnd),
      time: Number(r.time),
      occupancy: Number(r.occupancyBps) / 10_000,
      valuation: n6(r.valuation),
      grossRent: n6(r.grossRent),
      expenses: n6(r.expenses),
      attester: r.attester,
      attesterName: nameOf.get(r.attester) || "",
      reportHash: r.reportHash,
      reportURI: r.reportURI,
    });
    reportsBy.set(id, list);
  });

  type RawProp = { name: string; location: string; kind: number; docsURI: string; docsHash: string; imageURI: string; listedAt: bigint; soldAt: bigint };
  const properties: Property[] = (propRaw as RawProp[]).map((p, id) => ({
    id,
    name: p.name,
    location: p.location,
    kind: KINDS[Number(p.kind)] ?? "Mixed-use",
    docsURI: p.docsURI,
    docsHash: p.docsHash,
    imageURI: p.imageURI,
    listedAt: Number(p.listedAt),
    soldAt: Number(p.soldAt),
    reports: reportsBy.get(id) ?? [],
  }));

  return {
    readAt: Math.floor(Date.now() / 1000),
    block,
    aureSupply: supply === null ? null : n18(supply as bigint),
    nav: navHistory.at(-1) ?? null,
    navHistory,
    navFresh: oracle ? (oracleBase[1] as boolean) : false,
    navMaxAge: oracle ? Number(oracleBase[2] as bigint) : 0,
    staked: hasStaking ? n18(stakingBase[0] as bigint) : 0,
    cooling: hasStaking ? n18(stakingBase[1] as bigint) : 0,
    streamRate: hasStaking ? Number(stakingBase[2] as bigint) / 1e30 / 1e6 : 0,
    streamEnd: hasStaking ? Number(stakingBase[3] as bigint) : 0,
    totalStreamed: hasStaking ? n6(stakingBase[4] as bigint) : 0,
    managementBps: hasStaking ? Number(stakingBase[5] as bigint) : 0,
    distributions,
    properties,
  };
}

/** One wallet's position. Only read once $AURE and staking are live. */
export type Position = {
  aure: number;
  aureRaw: bigint;
  allowStake: bigint;
  staked: number;
  stakedRaw: bigint;
  earned: number;
  votes: number;
  cooling: number;
  coolingRaw: bigint;
  readyAt: number;
};

export async function loadPosition(user: Address): Promise<Position | null> {
  const { aure, staking } = ADDR;
  if (!aure || !staking) return null;
  const c = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) =>
    ({ address, abi, functionName, args }) as const;
  const r = (await client.multicall({
    allowFailure: false,
    contracts: [
      c(aure, erc20Abi, "balanceOf", [user]),
      c(aure, erc20Abi, "allowance", [user, staking]),
      c(staking, stakingAbi, "balanceOf", [user]),
      c(staking, stakingAbi, "earned", [user]),
      c(staking, stakingAbi, "getVotes", [user]),
      c(staking, stakingAbi, "unstakes", [user]),
    ],
  })) as unknown[];
  const [cool, ready] = r[5] as [bigint, bigint];
  return {
    aureRaw: r[0] as bigint,
    aure: n18(r[0] as bigint),
    allowStake: r[1] as bigint,
    stakedRaw: r[2] as bigint,
    staked: n18(r[2] as bigint),
    earned: n6(r[3] as bigint),
    votes: n18(r[4] as bigint),
    coolingRaw: cool,
    cooling: n18(cool),
    readyAt: Number(ready),
  };
}
