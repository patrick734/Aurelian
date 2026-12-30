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
| Govern | stAURE holders vote on the rent router: the management fee (max 20%), where fees go and who may send rent. Passed proposals wait 2 days in a timelock. Listing properties and valuations stay with the owner wallet. | `AurelianGovernor` |
| Rewards | Cumulative Merkle drops of AURE; each new root goes live 48 hours after it is proposed. | `AureDrop` |

## What is live now

Everything runs on Ink mainnet:

| Contract | Address |
| --- | --- |
| AURE token (hookit.fun) | `0xE1b56E37b351481c88171F86d9c1EbB13B7Dd9f8` |
| StakedAurelian (stAURE) | `0x2646c7399eF566ffb7fFfD2E5EB7cf406d02758D` |
| IncomeRouter | `0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641` |
| PropertyRegistry | `0x1A7497Ef1a4524bfA58C854713afd287E7E4D251` |
| NavOracle | `0xCD3aa14f7aE51A116354A130F284e7f9cBB9FC47` |
| AureDrop | `0x8Af1DF8efebE231D7F95d8146DCE81a82AF813A6` |
| AurelianGovernor | `0xF3eaA32F2C2Bd63ae62dd2BdE433C358DC2385c9` |
| TimelockController | `0xdcE223e213f97B090b2608006e6D7CeD5491fc37` |

Staking is open, and the rent router (fee, fee recipient, rent payers) is run by stAURE votes through the timelock. No property is listed and no rent has been paid yet; the first property goes on-chain only once it is really owned. Day-to-day owner jobs (listing a property, posting valuations, sending rent) are in [OPERATIONS.md](OPERATIONS.md).

An earlier version minted AURE against USDT0 at NAV. Its contracts are retired and listed in `contracts/deployments/57073-v1-retired.json`. The first governor and timelock, which never owned anything, are listed in `contracts/deployments/57073-governance-v1-retired.json`. No NAV was ever posted to them, so their minting never opened and no AURE was ever created from them.

## Repository

```
contracts/   Foundry project: contracts, tests (unit, fuzz, Ink mainnet fork), the deploy script and the governance handover script
web/         Next.js site: landing page, app (Overview, Get AURE, Stake & Yield, Govern, Properties, Proof of Performance), terms
scripts/     sync-deployment.mjs copies deployed addresses into the site
docs/        launch plan and X posts
```

## Develop

```bash
cd contracts && npm install && forge install foundry-rs/forge-std@v1.18.0 --no-git && forge test
cd web && npm install && npm run dev
```

`web/e2e/stake.e2e.cjs` drives the Stake & Yield page on an Ink fork with a test wallet: stake, rent, claim, cooldown and withdraw, each checked on-chain. Its header says how to run it.

The site reads everything from Ink in the browser (multicall every 20 seconds). There is no server or database. Parts whose contracts aren't deployed yet show "Launching on hookit.fun" and stay disabled.

## Example listings

The Properties page shows four example listings so visitors can see what a listing looks like. They sit under an "Example listings" heading that says Aurelian doesn't own them, each card notes its figures are illustrative, they use stock photos, and their figures are made up. They live in `web/src/lib/examples.ts`, are never read from the chain and never feed into any total. Real properties come only from the `PropertyRegistry`.

## Deploy

See [DEPLOY.md](DEPLOY.md).

## Photos

Photos in `web/public/photos` come from Unsplash (Unsplash License, see `CREDITS.md` there) and are labelled as illustrative or as examples on the site. A real property is only ever shown with the photo published for it on-chain.

## Disclaimer

Aurelian is independent and not affiliated with Ink, Kraken, Tether, hookit.fun or any protocol named as a planned integration. Nothing here is investment advice. See the site's Terms & disclosures.
