# Aurelian

**Own real buildings. Earn real yield. Fully on-chain.**

Aurelian puts the rent from real buildings on [Ink](https://inkonchain.com). Its token, **$AURE**, launches on [hookit.fun](https://hookit.fun); the date is not set yet and will be announced on X. Stake AURE to receive the net rent from the portfolio's buildings, paid in USDT0, and to vote on how Aurelian is run. Every property, valuation and rent payment is recorded on Ink.

AURE is a plain token created by the hookit.fun launch. These contracts do not mint it, sell it or set its price.

## How it works

| Step | What happens | Contract |
| --- | --- | --- |
| Get AURE | AURE launches on hookit.fun and trades at the market price. | (hookit.fun) |
| Properties | Each building is listed with its title and company documents (hash + link) and a photo. Named attesters publish each period's valuation, occupancy, rent and costs with their report. | `PropertyRegistry` |
| Valuations | A named, independent valuer posts the value of the whole portfolio with the hash and link of the report. Moves above a set limit need the owner. Published for transparency; it does not set AURE's price. | `NavOracle` |
| Rent | The property company sends net rent in USDT0. An optional management fee (capped at 20%) goes to the treasury; the rest goes to stakers. | `IncomeRouter` |
| Stake | Stake AURE as stAURE (non-transferable, with votes). Rent streams to stakers over 30 days from each payment. 7-day cooldown to unstake. Works with any ERC20 and credits only what arrives, so a transfer fee can't leave it short. | `StakedAurelian` |
| Govern | stAURE holders vote; changes run through a 2-day timelock. | `AurelianGovernor` |
| Rewards | Cumulative Merkle drops of AURE; each new root goes live 48 hours after it is proposed. | `AureDrop` |

## What is live now

The `PropertyRegistry` on Ink mainnet (`0x1A7497Ef1a4524bfA58C854713afd287E7E4D251`) is kept: it has no link to the token. Everything else is deployed by `script/Deploy.s.sol` once AURE exists on hookit.fun.

An earlier version minted AURE against USDT0 at NAV. Its contracts are retired and listed in `contracts/deployments/57073-v1-retired.json`. No NAV was ever posted to them, so their minting never opened and no AURE was ever created.

## Repository

```
contracts/   Foundry project: contracts, tests (unit, fuzz, Ink mainnet fork) and the deploy script
web/         Next.js site: landing page, app (Overview, Get AURE, Stake & Yield, Properties, Proof of Performance), terms
scripts/     sync-deployment.mjs copies deployed addresses into the site
docs/        launch plan and X posts
```

## Develop

```bash
cd contracts && npm install && forge install foundry-rs/forge-std@v1.18.0 --no-git && forge test
cd web && npm install && npm run dev
```

The site reads everything from Ink in the browser (multicall every 20 seconds). There is no server or database. Parts whose contracts aren't deployed yet show "Launching on hookit.fun" and stay disabled.

## Example listings

The Properties page shows four example listings so visitors can see what a listing looks like. They sit under an "Example listings" heading that says Aurelian doesn't own them, each card notes its figures are illustrative, they use stock photos, and their figures are made up. They live in `web/src/lib/examples.ts`, are never read from the chain and never feed into any total. Real properties come only from the `PropertyRegistry`.

## Deploy

See [DEPLOY.md](DEPLOY.md).

## Photos

Photos in `web/public/photos` come from Unsplash (Unsplash License, see `CREDITS.md` there) and are labelled as illustrative or as examples on the site. A real property is only ever shown with the photo published for it on-chain.

## Disclaimer

Aurelian is independent and not affiliated with Ink, Kraken, Tether, hookit.fun or any protocol named as a planned integration. Nothing here is investment advice. See the site's Terms & disclosures.
