/** Number formatting. Money from the contracts is USDT0 (6 decimals); AURE and valuations are 18 decimals. */
export const n6 = (v: bigint) => Number(v) / 1e6;
export const n18 = (v: bigint) => Number(v) / 1e18;

export function usd(v: number, digits = 2): string {
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function usdCompact(v: number): string {
  if (Math.abs(v) < 100_000) return usd(v, v < 100 ? 2 : 0);
  return "$" + v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
}

export function amount(v: number, digits = 2): string {
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function pct(v: number, digits = 2): string {
  return `${v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function date(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function ago(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m`;
}

/** Parses a user-typed decimal into base units; returns null for anything that isn't a positive number. */
export function parseUnitsSafe(text: string, decimals: number): bigint | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d*\.?\d*$/.test(t) || t === "" || t === ".") return null;
  const [w, f = ""] = t.split(".");
  if (f.length > decimals) return null;
  const v = BigInt(w || "0") * 10n ** BigInt(decimals) + BigInt((f + "0".repeat(decimals)).slice(0, decimals) || "0");
  return v > 0n ? v : null;
}
