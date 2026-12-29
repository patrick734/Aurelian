import type { Abi, Address } from "viem";
import { aureAbi, erc20Abi, fundAbi, oracleAbi, registryAbi, routerAbi, stakingAbi } from "./abi";
import { client } from "./chain";
import { ADDR, USDT0 } from "./config";

/** Everything public about Aurelian, read from Ink in a few batched calls. */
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
  toHolders: number;
  toStakers: number;
};
export type Protocol = {
  readAt: number;
  block: bigint;
  supply: number;
  eligible: number;
  totalIncome: number;
  restricted: boolean;
  nav: NavEntry | null;
  navHistory: NavEntry[];
  navFresh: boolean;
  navMaxAge: number;
  open: boolean;
  mintFeeBps: number;
  redeemFeeBps: number;
  supplyCap: number;
  minDeposit: number;
  queued: number;
  buffer: number;
  head: number;
  requestCount: number;
  totalDeposited: number;
  totalRedeemed: number;
  custodian: Address;
  custodianUsdt: number;
  staked: number;
  cooling: number;
  streamRate: number; // USDT0 per second
  streamEnd: number;
  totalStreamed: number;
  managementBps: number;
  boostBps: number;
  stakerFeeBps: number;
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
  const { aure, oracle, fund, registry, staking, router } = ADDR as { [K in keyof typeof ADDR]: Address };
  const c = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) =>
    ({ address, abi, functionName, args }) as const;

  const [block, base] = await Promise.all([
    client.getBlockNumber(),
    client.multicall({
      allowFailure: false,
      contracts: [
        c(aure, aureAbi, "totalSupply"),
        c(aure, aureAbi, "eligibleSupply"),
        c(aure, aureAbi, "totalIncome"),
        c(aure, aureAbi, "compliance"),
        c(oracle, oracleAbi, "count"),
        c(oracle, oracleAbi, "isFresh"),
        c(oracle, oracleAbi, "maxAge"),
        c(fund, fundAbi, "isOpen"),
        c(fund, fundAbi, "mintFeeBps"),
        c(fund, fundAbi, "redeemFeeBps"),
        c(fund, fundAbi, "supplyCap"),
        c(fund, fundAbi, "minDeposit"),
        c(fund, fundAbi, "queued"),
        c(fund, fundAbi, "buffer"),
        c(fund, fundAbi, "head"),
        c(fund, fundAbi, "requestCount"),
        c(fund, fundAbi, "totalDeposited"),
        c(fund, fundAbi, "totalRedeemed"),
        c(fund, fundAbi, "custodian"),
        c(staking, stakingAbi, "totalSupply"),
        c(staking, stakingAbi, "cooling"),
        c(staking, stakingAbi, "rate"),
        c(staking, stakingAbi, "streamEnd"),
        c(staking, stakingAbi, "totalStreamed"),
        c(router, routerAbi, "managementBps"),
        c(router, routerAbi, "boostBps"),
        c(router, routerAbi, "stakerFeeBps"),
        c(router, routerAbi, "distributionCount"),
        c(registry, registryAbi, "propertyCount"),
      ],
    }) as Promise<unknown[]>,
  ]);
  const v = base as [
    bigint, bigint, bigint, Address, bigint, boolean, bigint, boolean, bigint, bigint, bigint, bigint, bigint, bigint, bigint,
    bigint, bigint, bigint, Address, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint,
  ];
  const navCount = Number(v[4]);
  const distCount = Number(v[27]);
  const propCount = Math.min(Number(v[28]), MAX_PROPERTIES);
  const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

  const [navRaw, distRaw, propRaw, repCounts, custodianUsdt] = await Promise.all([
    client.multicall({ allowFailure: false, contracts: range(Math.max(0, navCount - HISTORY), navCount).map((i) => c(oracle, oracleAbi, "entry", [BigInt(i)])) }),
    client.multicall({ allowFailure: false, contracts: range(Math.max(0, distCount - HISTORY), distCount).map((i) => c(router, routerAbi, "distribution", [BigInt(i)])) }),
    client.multicall({ allowFailure: false, contracts: range(0, propCount).map((i) => c(registry, registryAbi, "property", [BigInt(i)])) }),
    client.multicall({ allowFailure: false, contracts: range(0, propCount).map((i) => c(registry, registryAbi, "reportCount", [BigInt(i)])) }),
    client.readContract({ address: USDT0, abi: erc20Abi, functionName: "balanceOf", args: [v[18]] }),
  ]);

  const reportCalls = (repCounts as bigint[]).flatMap((cnt, id) =>
    range(Math.max(0, Number(cnt) - MAX_REPORTS), Number(cnt)).map((i) => ({ id, call: c(registry, registryAbi, "report", [BigInt(id), BigInt(i)]) })),
  );
  const repRaw = reportCalls.length ? await client.multicall({ allowFailure: false, contracts: reportCalls.map((r) => r.call) }) : [];
  const attesterAddrs = [...new Set((repRaw as { attester: Address }[]).map((r) => r.attester))];
  const valuerAddrs = [...new Set((navRaw as { by: Address }[]).map((r) => r.by))];
  const names = attesterAddrs.length
    ? ((await client.multicall({ allowFailure: false, contracts: attesterAddrs.map((a) => c(registry, registryAbi, "attesters", [a])) })) as string[])
    : [];
  const nameOf = new Map(attesterAddrs.map((a, i) => [a, names[i]]));
  const vNames = valuerAddrs.length
    ? ((await client.multicall({ allowFailure: false, contracts: valuerAddrs.map((a) => c(oracle, oracleAbi, "valuers", [a])) })) as string[])
    : [];
  const valuerName = new Map(valuerAddrs.map((a, i) => [a, vNames[i]]));

  type RawNav = { nav: bigint; time: bigint; reportHash: string; reportURI: string; by: Address };
  const navHistory: NavEntry[] = (navRaw as RawNav[]).map((e) => ({ nav: n18(e.nav), time: Number(e.time), reportHash: e.reportHash, reportURI: e.reportURI, by: e.by, byName: valuerName.get(e.by) || "" }));

  type RawDist = { time: bigint; periodStart: bigint; periodEnd: bigint; amount: bigint; managementFee: bigint; toHolders: bigint; toStakers: bigint };
  const firstDist = Math.max(0, distCount - HISTORY);
  const distributions: Distribution[] = (distRaw as RawDist[]).map((d, i) => ({
    index: firstDist + i,
    time: Number(d.time),
    periodStart: Number(d.periodStart),
    periodEnd: Number(d.periodEnd),
    amount: n6(d.amount),
    managementFee: n6(d.managementFee),
    toHolders: n6(d.toHolders),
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
    supply: n18(v[0]),
    eligible: n18(v[1]),
    totalIncome: n6(v[2]),
    restricted: v[3] !== "0x0000000000000000000000000000000000000000",
    nav: navHistory.at(-1) ?? null,
    navHistory,
    navFresh: v[5],
    navMaxAge: Number(v[6]),
    open: v[7],
    mintFeeBps: Number(v[8]),
    redeemFeeBps: Number(v[9]),
    supplyCap: n18(v[10]),
    minDeposit: n6(v[11]),
    queued: n18(v[12]),
    buffer: n6(v[13]),
    head: Number(v[14]),
    requestCount: Number(v[15]),
    totalDeposited: n6(v[16]),
    totalRedeemed: n6(v[17]),
    custodian: v[18],
    custodianUsdt: n6(custodianUsdt as bigint),
    staked: n18(v[19]),
    cooling: n18(v[20]),
    streamRate: Number(v[21]) / 1e30 / 1e6,
    streamEnd: Number(v[22]),
    totalStreamed: n6(v[23]),
    managementBps: Number(v[24]),
    boostBps: Number(v[25]),
    stakerFeeBps: Number(v[26]),
    distributions,
    properties,
  };
}

/** One wallet's position. */
export type Position = {
  usdt: number;
  usdtRaw: bigint;
  aure: number;
  aureRaw: bigint;
  income: number;
  allowFund: bigint;
  allowFundAure: bigint;
  allowStake: bigint;
  staked: number;
  stakedRaw: bigint;
  earned: number;
  votes: number;
  cooling: number;
  coolingRaw: bigint;
  readyAt: number;
  claimable: number;
  requests: { id: number; amount: number; time: number; done: boolean }[];
};

const SCAN_REQUESTS = 300; // recent queue entries scanned for this wallet's requests

export async function loadPosition(user: Address, p: Protocol): Promise<Position> {
  const { aure, fund, staking } = ADDR as { [K in keyof typeof ADDR]: Address };
  const c = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) =>
    ({ address, abi, functionName, args }) as const;
  const r = (await client.multicall({
    allowFailure: false,
    contracts: [
      c(USDT0, erc20Abi, "balanceOf", [user]),
      c(aure, aureAbi, "balanceOf", [user]),
      c(aure, aureAbi, "claimableIncome", [user]),
      c(USDT0, erc20Abi, "allowance", [user, fund]),
      c(aure, aureAbi, "allowance", [user, fund]),
      c(aure, aureAbi, "allowance", [user, staking]),
      c(staking, stakingAbi, "balanceOf", [user]),
      c(staking, stakingAbi, "earned", [user]),
      c(staking, stakingAbi, "getVotes", [user]),
      c(staking, stakingAbi, "unstakes", [user]),
      c(fund, fundAbi, "claimable", [user]),
    ],
  })) as unknown[];
  const from = Math.max(0, p.requestCount - SCAN_REQUESTS);
  const ids = Array.from({ length: p.requestCount - from }, (_, i) => from + i);
  const reqs = ids.length
    ? ((await client.multicall({ allowFailure: false, contracts: ids.map((i) => c(fund, fundAbi, "requests", [BigInt(i)])) })) as [Address, bigint, bigint, boolean][])
    : [];
  const [cool, ready] = r[9] as [bigint, bigint];
  return {
    usdtRaw: r[0] as bigint,
    usdt: n6(r[0] as bigint),
    aureRaw: r[1] as bigint,
    aure: n18(r[1] as bigint),
    income: n6(r[2] as bigint),
    allowFund: r[3] as bigint,
    allowFundAure: r[4] as bigint,
    allowStake: r[5] as bigint,
    stakedRaw: r[6] as bigint,
    staked: n18(r[6] as bigint),
    earned: n6(r[7] as bigint),
    votes: n18(r[8] as bigint),
    coolingRaw: cool,
    cooling: n18(cool),
    readyAt: Number(ready),
    claimable: n6(r[10] as bigint),
    requests: reqs
      .map(([owner, amount, time, done], i) => ({ owner, id: ids[i], amount: n18(amount), time: Number(time), done }))
      .filter((q) => q.owner.toLowerCase() === user.toLowerCase())
      .map(({ id, amount, time, done }) => ({ id, amount, time, done })),
  };
}
