import type { Distribution, Property, Protocol } from "./protocol";

/** Figures shown on the site, all derived from on-chain data. null = not enough data to say. */
const YEAR = 365 * 86400;

/** The latest published valuation of the whole portfolio, or else the sum of the latest property reports. */
export function portfolioValue(p: Pick<Protocol, "nav" | "properties">): number | null {
  return p.nav ? p.nav.nav : attestedValue(p.properties);
}

/** Properties the fund still owns. */
export const owned = (props: Property[]) => props.filter((x) => x.soldAt === 0);

/** Sum of the latest attested valuation of each owned property. */
export function attestedValue(props: Property[]): number | null {
  const withReport = owned(props).filter((x) => x.reports.length > 0);
  if (!withReport.length) return null;
  return withReport.reduce((s, x) => s + x.reports[x.reports.length - 1].valuation, 0);
}

/** Occupancy across owned properties, weighted by each one's latest valuation. */
export function occupancy(props: Property[]): number | null {
  const latest = owned(props).map((x) => x.reports.at(-1)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const total = latest.reduce((s, r) => s + r.valuation, 0);
  if (!latest.length || total <= 0) return null;
  return latest.reduce((s, r) => s + r.occupancy * r.valuation, 0) / total;
}

/** Rent paid out to stakers (after any management fee) in the last `window` seconds. */
export function netRent(dists: Distribution[], now: number, window = YEAR): number {
  return dists.filter((d) => d.time > now - window).reduce((s, d) => s + d.toStakers, 0);
}

/**
 * Trailing rental yield, annualised: net rent paid over the covered periods (up to a year back),
 * scaled to a year, divided by today's portfolio value. Needs at least one payment.
 */
export function trailingYield(p: Pick<Protocol, "distributions" | "nav" | "properties">, now: number): number | null {
  const value = portfolioValue(p);
  const recent = p.distributions.filter((d) => d.time > now - YEAR);
  if (!value || !recent.length) return null;
  const start = Math.max(now - YEAR, Math.min(...recent.map((d) => d.periodStart)));
  const covered = Math.max(...recent.map((d) => d.periodEnd)) - start;
  if (covered <= 0) return null;
  return (netRent(recent, now) / covered) * YEAR / value;
}

/** USDT0 a year that 1,000 staked AURE would receive at the rate streaming now. null = nobody staking. */
export function rentPer1000(p: Pick<Protocol, "streamRate" | "streamEnd" | "staked">, now: number): number | null {
  if (p.staked <= 0) return null;
  if (now >= p.streamEnd || p.streamRate <= 0) return 0;
  return (p.streamRate * YEAR * 1000) / p.staked;
}

/** USDT0 a staker of `staked` receives over the next `days`, at the current stream, stopping where the stream ends. */
export function rentNextDays(p: Pick<Protocol, "streamRate" | "streamEnd" | "staked">, staked: number, now: number, days = 30): number {
  if (p.staked <= 0 || staked <= 0 || p.streamRate <= 0 || now >= p.streamEnd) return 0;
  const seconds = Math.min(p.streamEnd - now, days * 86400);
  return (p.streamRate * seconds * staked) / p.staked;
}

/** Share of owned value by property type, from the latest valuations. */
export function allocation(props: Property[]): { kind: Property["kind"]; value: number; share: number }[] {
  const by = new Map<Property["kind"], number>();
  for (const x of owned(props)) {
    const r = x.reports.at(-1);
    if (r) by.set(x.kind, (by.get(x.kind) ?? 0) + r.valuation);
  }
  const total = [...by.values()].reduce((s, v) => s + v, 0);
  return [...by.entries()].map(([kind, value]) => ({ kind, value, share: total ? value / total : 0 })).sort((a, b) => b.value - a.value);
}

/** NAV change versus the entry closest to `days` ago, as a fraction. */
export function navChange(p: Pick<Protocol, "navHistory">, days: number): number | null {
  const h = p.navHistory;
  if (h.length < 2) return null;
  const last = h[h.length - 1];
  const target = last.time - days * 86400;
  const past = [...h].reverse().find((e) => e.time <= target) ?? h[0];
  if (past === last || past.nav <= 0) return null;
  return last.nav / past.nav - 1;
}

/** Net rent over valuation for a property's latest report, annualised over that report's period. */
export function propertyYield(x: Property): number | null {
  const r = x.reports.at(-1);
  if (!r || !r.valuation || r.periodEnd <= r.periodStart) return null;
  return ((r.grossRent - r.expenses) / r.valuation) * ((365 * 86400) / (r.periodEnd - r.periodStart));
}

