// End-to-end check of the Stake & Yield page against an Ink fork, with a test wallet injected as window.ethereum.
// It stakes, receives rent, claims, cools down and withdraws through the real UI, and checks each step on-chain.
//
// Run from web/ (needs Foundry's anvil and cast, and Playwright):
//   anvil --fork-url https://rpc-gel.inkonchain.com --fork-block-number <latest minus 10> --port 8553 --chain-id 57073
//   give the test wallet AURE on the fork (see FUNDER below), then:
//   NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8553 npx next build && npx next start -p 3323
//   node e2e/stake.e2e.cjs [screenshot dir]
// Move .env.local aside before building so the site uses the addresses in src/lib/deployment.json.
const dep = require("../src/lib/deployment.json");
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const A = process.env.FORK_RPC || "http://127.0.0.1:8553", SITE = (process.env.SITE || "http://localhost:3323") + "/app/stake", SHOTS = process.argv[2] || ".";
const U0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"; // anvil's public dev account, unlocked on the fork
const T = dep.AurelianToken, ST = dep.StakedAurelian, RT = dep.IncomeRouter;
const USDT0 = "0x0200C29006150606B650577BBE7B6248F58470c1"; // USDT0 on Ink
const D = process.env.PAYER || "0xfa5A4A82a5FD0cEde61be891341E6570A4D8Fd08"; // a rent payer on the IncomeRouter
const PM = "0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32"; // Uniswap v4 PoolManager on Ink, used only as a USDT0 source on the fork
const cast = (a) => execSync(`cast ${a} -r ${A}`, { encoding: "utf8" }).trim().split(" ")[0];
const chainNow = () => Number(cast("block -f timestamp"));
const warp = (s) => { cast(`rpc evm_increaseTime ${s}`); cast("rpc evm_mine"); };
const inject = () => {
  window.ethereum = {
    isMetaMask: false,
    request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"];
      if (method === "eth_chainId") return "0xdef1";
      const r = await fetch(window.__FORK_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ?? [] }) });
      const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), j.error); return j.result;
    },
    on() {}, removeListener() {},
  };
};
async function open(b, ts) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.errs = errs;
  await p.addInitScript((rpc) => { window.__FORK_RPC = rpc; }, A);
  await p.addInitScript(inject);
  if (ts) { await p.clock.install({ time: new Date(ts * 1000) }); await p.clock.resume(); }
  await p.goto(SITE, { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  await p.getByRole("button", { name: /Connect wallet/ }).first().click(); await p.waitForTimeout(3000);
  return p;
}
const action = (p) => p.locator("button.btn-accent.w-full");
(async () => {
  const b = await chromium.launch(); const log = (...a) => console.log(...a);
  // 1. stake 1,000 AURE through the page (approve + stake)
  const start = cast(`call ${T} "balanceOf(address)(uint256)" ${U0}`);
  if (start === "0") throw new Error("give the test wallet some AURE on the fork first");
  let p = await open(b);
  log("wallet shown:", (await p.locator("body").innerText()).includes("0xf39F"));
  await p.locator("input").first().fill("1000"); await p.waitForTimeout(500);
  log("stake button:", (await action(p).innerText()).trim(), "enabled:", await action(p).isEnabled());
  await action(p).click(); await p.waitForTimeout(12000);
  log("on-chain stAURE:", cast(`call ${ST} "balanceOf(address)(uint256)" ${U0}`), "AURE left:", cast(`call ${T} "balanceOf(address)(uint256)" ${U0}`));
  await p.screenshot({ path: SHOTS + "/e2e-1-staked.png" });
  // 2. property company sends 500 USDT0 of rent; let 15 of 30 days stream
  cast(`rpc anvil_impersonateAccount ${PM}`); cast(`rpc anvil_setBalance ${PM} 0x56BC75E2D63100000`);
  cast(`send ${USDT0} "transfer(address,uint256)" ${D} 500000000 --from ${PM} --unlocked`);
  cast(`rpc anvil_impersonateAccount ${D}`);
  cast(`send ${USDT0} "approve(address,uint256)" ${RT} 500000000 --from ${D} --unlocked`);
  const n = chainNow(); cast(`send ${RT} "distributeRent(uint256,uint64,uint64)" 500000000 ${n - 2592000} ${n} --from ${D} --unlocked`);
  warp(15 * 86400);
  await p.close(); p = await open(b, chainNow());
  const txt = await p.locator("body").innerText();
  log("page shows ready-to-claim:", (txt.match(/Ready to claim\s*\n?\s*\$[\d.,]+/i) || [""])[0].replace(/\s+/g, " "));
  await p.screenshot({ path: SHOTS + "/e2e-2-rent.png", fullPage: true });
  // 3. claim through the page
  await p.getByRole("button", { name: /^Claim$/ }).click(); await p.waitForTimeout(10000);
  const claimed = cast(`call ${USDT0} "balanceOf(address)(uint256)" ${U0}`);
  log("USDT0 claimed on-chain:", claimed);
  // 4. unstake: start cooldown, wait 7 days, withdraw
  await p.getByRole("button", { name: /^Unstake$/ }).click(); await p.waitForTimeout(500);
  await p.locator("input").first().fill("1000"); await p.waitForTimeout(500);
  log("unstake button:", (await action(p).innerText()).trim());
  await action(p).click(); await p.waitForTimeout(10000);
  log("total cooling on-chain:", cast(`call ${ST} "cooling()(uint256)"`), "stAURE:", cast(`call ${ST} "balanceOf(address)(uint256)" ${U0}`));
  warp(7 * 86400 + 60);
  await p.close(); p = await open(b, chainNow());
  await p.getByRole("button", { name: /^Withdraw$/ }).click(); await p.waitForTimeout(10000);
  log("AURE after withdraw:", cast(`call ${T} "balanceOf(address)(uint256)" ${U0}`), "stAURE:", cast(`call ${ST} "balanceOf(address)(uint256)" ${U0}`));
  await p.screenshot({ path: SHOTS + "/e2e-3-withdrawn.png" });
  const ok = cast(`call ${T} "balanceOf(address)(uint256)" ${U0}`) === start && cast(`call ${ST} "balanceOf(address)(uint256)" ${U0}`) === "0" && Number(claimed) > 0 && p.errs.length === 0;
  log("page errors:", p.errs); log(ok ? "E2E PASSED" : "E2E FAILED"); if (!ok) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error("E2E FAILED", e.message); process.exit(1); });
