// Copies the mainnet deployment written by the deploy script into the website.
// Usage (from the repo root): node scripts/sync-deployment.mjs [name]   (default name: 57073, Ink mainnet)
import { readFileSync, writeFileSync } from "node:fs";

const name = process.argv[2] ?? "57073";
const src = new URL(`../contracts/deployments/${name}.json`, import.meta.url);
const dst = new URL("../web/src/lib/deployment.json", import.meta.url);
const KEYS = ["AurelianToken", "NavOracle", "AurelianFund", "PropertyRegistry", "StakedAurelian", "IncomeRouter", "AureDrop", "AllowList", "Governor", "Timelock"];

const d = JSON.parse(readFileSync(src, "utf8"));
const out = {};
for (const k of KEYS) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(d[k] ?? "")) throw new Error(`${k} missing or not an address in ${src.pathname}`);
  out[k] = d[k];
}
out.deployBlock = Number(d.deployBlock);
writeFileSync(dst, JSON.stringify(out, null, 2) + "\n");
console.log(`web/src/lib/deployment.json updated from deployments/${name}.json`);
for (const k of KEYS) console.log(`  ${k.padEnd(17)} ${out[k]}`);
