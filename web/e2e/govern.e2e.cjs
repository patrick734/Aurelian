// End-to-end check of the Govern page against an Ink fork where Governance.s.sol has run: a test wallet
// stakes, proposes a 2% management fee through the page, votes, queues and runs it, and the fee is checked
// on-chain. Run like stake.e2e.cjs, building with NEXT_PUBLIC_GOVERNOR and NEXT_PUBLIC_TIMELOCK set to the
// fork's governor and timelock if they differ from src/lib/deployment.json:
//   node e2e/govern.e2e.cjs [screenshot dir]
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const dep = require("../src/lib/deployment.json");
const A = process.env.FORK_RPC || "http://127.0.0.1:8554", SITE = (process.env.SITE || "http://localhost:3324") + "/app/govern", SHOTS = process.argv[2] || ".";
const U0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"; // anvil's public dev account, unlocked on the fork
const T = dep.AurelianToken, ST = dep.StakedAurelian, RT = dep.IncomeRouter;
const cast = (a) => execSync(`cast ${a} -r ${A}`, { encoding: "utf8" }).trim().split(" ")[0];
const chainNow = () => Number(cast("block -f timestamp"));
const warp = (s) => { cast(`rpc evm_increaseTime ${s}`); cast("rpc evm_mine"); };
const inject = () => {
  window.ethereum = {
    request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"];
      if (method === "eth_chainId") return "0xdef1";
      const r = await fetch(window.__FORK_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ?? [] }) });
      const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), j.error); return j.result;
    },
    on() {}, removeListener() {},
  };
};
async function open(b) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.errs = errs;
  await p.addInitScript((rpc) => { window.__FORK_RPC = rpc; }, A);
  await p.addInitScript(inject);
  await p.clock.install({ time: new Date(chainNow() * 1000) }); await p.clock.resume();
  await p.goto(SITE, { waitUntil: "networkidle" }); await p.waitForTimeout(2000);
  await p.getByRole("button", { name: /Connect wallet/ }).first().click(); await p.waitForTimeout(4000);
  return p;
}
const text = (p) => p.locator("body").innerText();
(async () => {
  const log = (...a) => console.log(...a);
  if (cast(`call ${T} "balanceOf(address)(uint256)" ${U0}`) === "0") throw new Error("give the test wallet some AURE on the fork first");
  cast(`send ${T} "approve(address,uint256)" ${ST} 2000000000000000000000 --from ${U0} --unlocked`);
  cast(`send ${ST} "stake(uint256)" 2000000000000000000000 --from ${U0} --unlocked`);
  warp(5);
  const b = await chromium.launch();
  let p = await open(b);
  let t = await text(p);
  log("controls shown:", /Stakers, by vote/.test(t), "team wallet rows:", (t.match(/Team wallet/g) || []).length, "votes:", (t.match(/([\d,.]+)\s*votes/) || [])[1]);
  await p.screenshot({ path: SHOTS + "/gov-1-before.png", fullPage: true });

  // propose a 2% management fee through the form
  await p.getByPlaceholder("e.g. 2").fill("2");
  await p.getByPlaceholder("e.g. Set the management fee to 2%").fill("Set the management fee to 2%");
  await p.locator("textarea").fill("Covers the property company's costs of collecting rent.");
  await p.getByRole("button", { name: "Submit proposal" }).click(); await p.waitForTimeout(10000);
  t = await text(p);
  log("proposal listed:", /Proposal 1/.test(t), "state pending:", /PENDING|Pending/.test(t), "title found:", t.includes("Set the management fee to 2%\nby") || /Set the management fee to 2%[\s\S]{0,40}by/.test(t), "action:", /Set the management fee to 2\.00% of rent/.test(t));
  await p.screenshot({ path: SHOTS + "/gov-2-proposed.png", fullPage: true });

  // voting opens after 2 days
  warp(2 * 86400 + 5); await p.close(); p = await open(b);
  await p.getByRole("button", { name: "Vote for" }).click(); await p.waitForTimeout(10000);
  t = await text(p);
  log("voted:", /You voted on this proposal/.test(t), "passing:", /· passing/.test(t));
  await p.screenshot({ path: SHOTS + "/gov-3-voted.png", fullPage: true });

  // voting closes after 5 days: queue, then run after the 2-day timelock
  warp(5 * 86400 + 5); await p.close(); p = await open(b);
  await p.getByRole("button", { name: "Queue in the timelock" }).click(); await p.waitForTimeout(10000);
  log("queued:", /QUEUED|Queued/.test(await text(p)));
  warp(2 * 86400 + 5); await p.close(); p = await open(b);
  await p.getByRole("button", { name: "Run proposal" }).click(); await p.waitForTimeout(10000);
  t = await text(p);
  const fee = cast(`call ${RT} "managementBps()(uint256)"`);
  log("executed:", /EXECUTED|Executed/.test(t), "router fee on-chain:", fee);
  await p.screenshot({ path: SHOTS + "/gov-4-executed.png", fullPage: true });
  const ok = fee === "200" && p.errs.length === 0;
  log("page errors:", p.errs); log(ok ? "E2E PASSED" : "E2E FAILED"); if (!ok) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error("E2E FAILED", e.message); process.exit(1); });
