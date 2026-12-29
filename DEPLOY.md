# Deploying Aurelian to Ink mainnet

Everything below runs from your own machine or server. Private keys go into Foundry's encrypted keystore with `cast wallet import`; never paste them anywhere else.

## 1. Decide the roles (public addresses only)

| Role | What it does |
| --- | --- |
| `owner` | Lists properties, sets fees and limits, posts the first NAV and large NAV moves, adds valuers and attesters. Use a multisig. |
| `guardian` | Can pause the fund for up to 72 hours. |
| `custodian` | The property company's wallet: receives deposits, pays rent, funds redemptions. |
| `treasury` | Receives the management fee (0% by default). |
| `nav.valuer` | The independent valuer's address; also set as an attester. Give its public name in `valuerName`. |

## 2. Configure

```bash
cd contracts
cp config/mainnet.example.json config/mainnet.json
```

Fill in the addresses and `valuerName`. Defaults: 0.5% mint and redeem fee, $10 minimum, no supply cap, 10% max NAV move per valuer post, NAV goes stale after 35 days, 20% of rent boosted to stakers, 50% of fees to stakers.

## 3. Test

```bash
npm install
forge install foundry-rs/forge-std@v1.18.0 --no-git
forge test
```

## 4. Import the deployer key (once)

```bash
cast wallet import aurelian-deployer --interactive
```

Fund that address with a little ETH on Ink (a full deploy used about 0.0002 ETH in rehearsal).

## 5. Deploy

```bash
forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --account aurelian-deployer --broadcast
```

This deploys and wires all 10 contracts and writes `deployments/57073.json`. If `owner` is not the deployer, ownership is handed over and the owner must accept it.

## 6. Owner accepts ownership

From the owner (multisig UI, or `cast send <contract> "acceptOwnership()" --account <owner-keystore>`), accept on: AurelianToken, NavOracle, AurelianFund, PropertyRegistry, IncomeRouter, AllowList, AureDrop.

## 7. Publish the site

```bash
cd ..
node scripts/sync-deployment.mjs
git add web/src/lib/deployment.json && git commit -m "Ink mainnet addresses" && git push
```

On Vercel, import the repo with **Root Directory = `web`**. No environment variables are required; see `web/.env.example` for optional ones.

## 8. Open the fund

1. **List the first property** (owner): `PropertyRegistry.list(name, location, kind, docsURI, docsHash, imageURI)`. Kind: 0 Residential, 1 Commercial, 2 Industrial, 3 Mixed-use. Upload the documents and photo to IPFS first and use `ipfs://` links; `docsHash` is the keccak256 of the documents bundle.
2. **Post the first NAV** (owner): `NavOracle.postByOwner(navUsd18, reportHash, reportURI)`. For example 10 USD per AURE = `10000000000000000000`. Minting opens immediately.
3. Each period the valuer posts NAV with `NavOracle.post(...)` and reports with `PropertyRegistry.submitReport(...)`, and the custodian approves USDT0 to the IncomeRouter and calls `distributeRent(amount, periodStart, periodEnd)`.

## 9. Verify the source

```bash
forge verify-contract <address> src/AurelianToken.sol:AurelianToken --chain 57073 --verifier blockscout --verifier-url https://explorer.inkonchain.com/api/ --watch
```

Repeat for each contract (constructor arguments are in the broadcast file under `broadcast/`).
