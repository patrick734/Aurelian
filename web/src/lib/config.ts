import { getAddress, isAddress, type Address } from "viem";
import dep from "./deployment.json";

/** Site settings. Defaults are for Ink mainnet; NEXT_PUBLIC_* variables override them. */
const env = (v: string | undefined) => (v ?? "").trim();
const addr = (v: string | undefined): Address | undefined => (v && isAddress(v) ? getAddress(v) : undefined);
const d = dep as Record<string, string | number | undefined>;

/** Public site URL for share cards and links: NEXT_PUBLIC_SITE_URL, else Vercel's production domain, else localhost. */
const vercelHost = env(process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL) || env(process.env.VERCEL_PROJECT_PRODUCTION_URL);
export const SITE_URL = (env(process.env.NEXT_PUBLIC_SITE_URL) || (vercelHost ? `https://${vercelHost}` : "") || "http://localhost:3000").replace(/\/+$/, "");
export const CHAIN_ID = 57073;
export const RPC_URL = env(process.env.NEXT_PUBLIC_RPC_URL) || "https://rpc-gel.inkonchain.com";
export const EXPLORER_URL = (env(process.env.NEXT_PUBLIC_EXPLORER_URL) || "https://explorer.inkonchain.com").replace(/\/+$/, "");
export const X_URL = env(process.env.NEXT_PUBLIC_X_URL) || "https://x.com/AurelianOnInk";
export const DOCS_URL = env(process.env.NEXT_PUBLIC_DOCS_URL);
export const CONTACT_EMAIL = env(process.env.NEXT_PUBLIC_CONTACT_EMAIL);
/** hookit.fun, where $AURE launches. Set NEXT_PUBLIC_HOOKIT_URL to the token's own page once it exists. */
export const HOOKIT_URL = env(process.env.NEXT_PUBLIC_HOOKIT_URL) || "https://hookit.fun";
export const IPFS_GATEWAY = (env(process.env.NEXT_PUBLIC_IPFS_GATEWAY) || "https://ipfs.io/ipfs/").replace(/\/?$/, "/");

export const USDT0: Address = "0x0200C29006150606B650577BBE7B6248F58470c1";

// NEXT_PUBLIC_ variables must be read literally for Next to inline them
export const ADDR = {
  aure: addr(env(process.env.NEXT_PUBLIC_AURE)) ?? addr(d.AurelianToken as string | undefined),
  oracle: addr(env(process.env.NEXT_PUBLIC_NAV_ORACLE)) ?? addr(d.NavOracle as string | undefined),
  registry: addr(env(process.env.NEXT_PUBLIC_REGISTRY)) ?? addr(d.PropertyRegistry as string | undefined),
  staking: addr(env(process.env.NEXT_PUBLIC_STAKING)) ?? addr(d.StakedAurelian as string | undefined),
  router: addr(env(process.env.NEXT_PUBLIC_INCOME_ROUTER)) ?? addr(d.IncomeRouter as string | undefined),
  drop: addr(env(process.env.NEXT_PUBLIC_DROP)) ?? addr(d.AureDrop as string | undefined),
  governor: addr(env(process.env.NEXT_PUBLIC_GOVERNOR)) ?? addr(d.Governor as string | undefined),
  timelock: addr(env(process.env.NEXT_PUBLIC_TIMELOCK)) ?? addr(d.Timelock as string | undefined),
};

/** True once the site knows a PropertyRegistry to read: the on-chain record of properties. */
export const DEPLOYED = Boolean(ADDR.registry);
/** True once $AURE has launched on hookit.fun and its address is set. */
export const TOKEN_LIVE = Boolean(ADDR.aure);
/** True once staking and the rent router are deployed around the launched token. */
export const STAKING_LIVE = Boolean(ADDR.aure && ADDR.staking && ADDR.router);

export const explorerAddress = (a: string) => `${EXPLORER_URL}/address/${a}`;
export const explorerTx = (h: string) => `${EXPLORER_URL}/tx/${h}`;
export const ipfs = (uri: string) => (uri.startsWith("ipfs://") ? IPFS_GATEWAY + uri.slice(7) : uri);
