# Deploying Aurelian to Ink mainnet

Everything below runs from your own machine or server. Private keys go into Foundry's encrypted keystore with `cast wallet import`; never paste them anywhere else.

The `PropertyRegistry` is already live at `0x1A7497Ef1a4524bfA58C854713afd287E7E4D251` and is reused. The rest is deployed **after $AURE has launched on hookit.fun**, because the staking contract needs the token's address.

## 1. Roles (public addresses only)

| Role | What it does |
| --- | --- |
| `owner` | Lists properties, adds valuers and attesters, posts the first valuation and large moves, chooses who may send rent, sets the management fee (max 20%). Use a multisig. |
| `custodian` | The property company's wallet: sends the rent. |
| `treasury` | Receives the management fee (0% by default). |
| `nav.valuer` | The independent valuer's address. Give its public name in `valuerName`. |

## 2. Configure, once AURE exists

In `contracts/config/mainnet.json`, set `addresses.aure` to the AURE token address from hookit.fun. Check it on the explorer first: the right name and symbol, and the address hookit.fun shows for the launch. `addresses.registry` is already set to the live registry.

Defaults: 10% max valuation move per valuer post, a valuation counts as stale after 35 days, 0% management fee, 2-day timelock.

## 3. Test

```bash
npm install
forge install foundry-rs/forge-std@v1.18.0 --no-git
forge test
```

## 4. Deploy

```bash
forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --account aurelian-deployer --broadcast
```

This deploys NavOracle, StakedAurelian, IncomeRouter, AureDrop, the Timelock and the Governor, wires them to the AURE token and the existing registry, and writes `deployments/57073.json`. If `owner` is not the deployer, ownership is handed over and the owner must accept it on NavOracle, IncomeRouter and AureDrop.

## 5. Publish the site

```bash
cd ..
node scripts/sync-deployment.mjs
git add web/src/lib/deployment.json contracts/deployments/57073.json && git commit -m "AURE live: staking and rent contracts" && git push
```

On Vercel (Root Directory = `web`), set `NEXT_PUBLIC_HOOKIT_URL` to the token's hookit.fun page. The site switches from "Launching on hookit.fun" to live staking as soon as the new addresses are in.

## 6. Run it

1. **List a property** (registry owner): `PropertyRegistry.list(name, location, kind, docsURI, docsHash, imageURI)`. Kind: 0 Residential, 1 Commercial, 2 Industrial, 3 Mixed-use. Upload the documents and photo to IPFS first and use `ipfs://` links; `docsHash` is the keccak256 of the documents bundle.
2. **Name the valuer as an attester** on the registry: `PropertyRegistry.setAttester(valuer, name)`.
3. **Post the first valuation** (owner): `NavOracle.postByOwner(valueUsd18, reportHash, reportURI)`: the value of the whole portfolio in USD with 18 decimals. For example $2,000,000 = `2000000000000000000000000`.
4. Each period: the valuer posts with `NavOracle.post(...)` and `PropertyRegistry.submitReport(...)`; the custodian approves USDT0 to the IncomeRouter and calls `distributeRent(amount, periodStart, periodEnd)`.

## 7. Verify the source

```bash
forge verify-contract <address> src/StakedAurelian.sol:StakedAurelian --chain 57073 --verifier blockscout --verifier-url https://explorer.inkonchain.com/api/ --watch
```

If the explorer's Cloudflare check blocks this from a server, verify in the browser with the standard JSON input instead. Build with the same forge version you deploy with, so the metadata hash matches.

## Retired contracts

`deployments/57073-v1-retired.json` lists the first version's contracts (AURE minted at NAV). No NAV was posted to them, so minting never opened and no AURE exists from them. Leave them untouched; the site no longer reads them.
