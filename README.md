# Aurelian

**Own real buildings. Earn real yield. Fully on-chain.**

Aurelian is a tokenized real estate protocol on [Ink](https://inkonchain.com). One token, **AURE**, represents a share of a portfolio of income-producing buildings. AURE is minted when USDT0 is deposited at the published net asset value (NAV) and burned when it is redeemed, so supply always follows the money in the fund. Net rent is paid to holders in USDT0, and every valuation, property report and payment is recorded on Ink.

There is no presale, no bonding curve and no team allocation of AURE.

## How it works

| Step | What happens | Contract |
| --- | --- | --- |
| Mint | Deposit USDT0, receive AURE at the current NAV (minus a capped mint fee). Deposits go to the property company's wallet. | `AurelianFund` |
| NAV | A named, independent valuer posts NAV with the hash and link of the valuation report. Moves above a set limit need the owner; stale NAV pauses minting and redemptions. | `NavOracle` |
| Properties | Each building is listed with its title and company documents (hash + link) and a photo. Named attesters publish each period's valuation, occupancy, rent and costs with their report. | `PropertyRegistry` |
| Rent | The property company sends net rent in USDT0. It is split: optional management fee, a boost for stakers, and the rest to every AURE holder by balance. | `IncomeRouter`, `AurelianToken` |
| Stake | Stake AURE as stAURE (non-transferable, with votes) for the staker boost, a share of fees, and governance. 7-day cooldown to unstake. | `StakedAurelian` |
| Redeem | Join a first-in, first-out queue, paid at the NAV current when your turn comes, from USDT0 the property company sends to the fund. Cancel any time before payment. | `AurelianFund` |
| Govern | stAURE holders vote; changes run through a 2-day timelock. | `AurelianGovernor` |
| Rewards | Cumulative Merkle drops of AURE; each new root goes live 48 hours after it is proposed. | `AureDrop` |
| Compliance | Optional allowlist, off unless switched on. | `AllowList` |

## Repository

```
contracts/   Foundry project: the 10 contracts, tests (unit, fuzz, Ink mainnet fork) and the deploy script
web/         Next.js site: landing page, app (Overview, Invest, Stake & Yield, Properties, Proof of Performance), terms
scripts/     sync-deployment.mjs copies deployed addresses into the site
docs/        launch plan and X posts
```

## Develop

```bash
cd contracts && npm install && forge install foundry-rs/forge-std@v1.18.0 --no-git && forge test
cd web && npm install && npm run dev
```

The site reads everything from Ink in the browser (multicall every 20 seconds). There is no server or database. Until contracts are deployed it shows a "not deployed yet" state; until the first property is listed, property sections show "First property coming soon". No figures are made up.

## Deploy

See [DEPLOY.md](DEPLOY.md).

## Photos

Generic photos in `web/public/photos` are illustrative (Unsplash License, see `CREDITS.md` there) and are labelled as such on the site. A property is only ever shown with the photo published for it on-chain.

## Disclaimer

Aurelian is independent and not affiliated with Ink, Kraken, Tether or any protocol named as a planned integration. Nothing here is investment advice. See the site's Terms & disclosures.
