# Running Aurelian

Owner jobs on Ink mainnet, as `cast` commands. Run them on the server where the `aurelian-deployer` keystore lives; each one asks for the keystore password. Words in CAPITALS are the values you fill in for that job.

| Contract | Address |
| --- | --- |
| AURE token | `0xE1b56E37b351481c88171F86d9c1EbB13B7Dd9f8` |
| Property registry | `0x1A7497Ef1a4524bfA58C854713afd287E7E4D251` |
| Valuation oracle | `0xCD3aa14f7aE51A116354A130F284e7f9cBB9FC47` |
| Staking (stAURE) | `0x2646c7399eF566ffb7fFfD2E5EB7cf406d02758D` |
| Rent router | `0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641` |
| Rewards drop | `0x8Af1DF8efebE231D7F95d8146DCE81a82AF813A6` |
| Governor | `0xF3eaA32F2C2Bd63ae62dd2BdE433C358DC2385c9` |
| Timelock (2 days, owns the rent router) | `0xdcE223e213f97B090b2608006e6D7CeD5491fc37` |
| USDT0 | `0x0200C29006150606B650577BBE7B6248F58470c1` |

Owner, rent payer and treasury: `0xfa5A4A82a5FD0cEde61be891341E6570A4D8Fd08`.

Units: money in the registry and in rent is USD with **6 decimals** ($1 = `1000000`). The portfolio valuation in the oracle uses **18 decimals** ($1 = `1000000000000000000`). Times are Unix seconds (`date -u -d 2027-01-31 +%s`).

## Before the first property

**Name the valuer** (both the oracle and the registry), once per valuer:

```
cast send 0xCD3aa14f7aE51A116354A130F284e7f9cBB9FC47 "setValuer(address,string)" VALUER_ADDRESS "VALUER NAME" --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
cast send 0x1A7497Ef1a4524bfA58C854713afd287E7E4D251 "setAttester(address,string)" VALUER_ADDRESS "VALUER NAME" --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
```

Use the valuer's real public name: it is shown next to every report they sign.

## List a property

1. Put the title deed, company documents and lease summary in one file (a zip or PDF), upload it and the photo to IPFS, and note both `ipfs://` links.
2. Fingerprint the documents file (run in `web/`):

```
node -e "const {keccak256}=require('viem');console.log(keccak256(require('fs').readFileSync(process.argv[1])))" DOCS_FILE
```

3. List it. Kind: `0` Residential, `1` Commercial, `2` Industrial, `3` Mixed-use.

```
cast send 0x1A7497Ef1a4524bfA58C854713afd287E7E4D251 "list(string,string,uint8,string,bytes32,string)" "NAME" "CITY, COUNTRY" KIND "ipfs://DOCS_CID" DOCS_HASH "ipfs://PHOTO_CID" --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
```

The first property gets id `0`, the next `1`, and so on. It appears on the Properties page at once.

## Each period

**The valuer reports on each property** (from the valuer's own wallet). Occupancy is in basis points (95% = `9500`):

```
cast send 0x1A7497Ef1a4524bfA58C854713afd287E7E4D251 "submitReport(uint256,uint64,uint64,uint16,uint128,uint128,uint128,bytes32,string)" PROPERTY_ID PERIOD_START PERIOD_END OCCUPANCY_BPS VALUATION_USD6 GROSS_RENT_USD6 EXPENSES_USD6 REPORT_HASH "ipfs://REPORT_CID" --account VALUER_KEYSTORE --rpc-url https://rpc-gel.inkonchain.com
```

**Post the portfolio valuation.** The first one, or any move over 10%, comes from the owner; later ones from the valuer with `post` instead of `postByOwner`:

```
cast send 0xCD3aa14f7aE51A116354A130F284e7f9cBB9FC47 "postByOwner(uint256,bytes32,string)" VALUE_USD18 REPORT_HASH "ipfs://REPORT_CID" --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
```

**Send the rent.** The payer wallet needs the USDT0. Approve, then distribute; the period's end can't be in the future:

```
cast send 0x0200C29006150606B650577BBE7B6248F58470c1 "approve(address,uint256)" 0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641 AMOUNT_USD6 --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
cast send 0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641 "distributeRent(uint256,uint64,uint64)" AMOUNT_USD6 PERIOD_START PERIOD_END --account aurelian-deployer --rpc-url https://rpc-gel.inkonchain.com
```

The rent streams to stakers over the next 30 days. If nobody is staking, it waits for the first staker.

## Governance

Who runs what:

| Contract | Run by | What it controls |
| --- | --- | --- |
| Rent router | Timelock, by stAURE vote | Management fee (max 20%), fee recipient, rent payers |
| Property registry | Owner wallet | Listing properties, naming attesters |
| Valuation oracle | Owner wallet | Naming valuers, valuations |
| Rewards drop | Owner wallet | Publishing AURE drops |

A proposal needs 1,000 staked AURE. Voting opens 2 days later and lasts 5 days; it passes with more For than Against and For + Abstain at 5% of staked AURE or more. Then anyone queues it, and 2 days later anyone runs it. All of this is on the Govern page.

The first governor (`0xfaBc9Bf4d5FA483D607e3C883289A08418287E5c`) and timelock (`0xd38f0D7C0177383f18FfE78a6CAb36EBAaf62215`) never owned anything and are retired (`contracts/deployments/57073-governance-v1-retired.json`); `script/Governance.s.sol` replaced them and handed the rent router over at block 65147798.

## Checks anyone can run

```
cast call 0x2646c7399eF566ffb7fFfD2E5EB7cf406d02758D "totalSupply()(uint256)" --rpc-url https://rpc-gel.inkonchain.com
cast call 0x1A7497Ef1a4524bfA58C854713afd287E7E4D251 "propertyCount()(uint256)" --rpc-url https://rpc-gel.inkonchain.com
cast call 0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641 "distributionCount()(uint256)" --rpc-url https://rpc-gel.inkonchain.com
cast call 0x944BC5B346baf630Bf2Dfc1cC59Ca58383014641 "owner()(address)" --rpc-url https://rpc-gel.inkonchain.com
```

## Rules

- Nothing goes on-chain about a building before it is really owned and its documents are real.
- The management fee is 0%. The fee (max 20%), the fee recipient and the list of rent payers belong to the timelock: only a passed stAURE vote can change them, on the site's Govern page, and it then waits 2 days. The owner wallet cannot.
- Before a release, run the browser tests in `web/e2e/stake.e2e.cjs` and `web/e2e/govern.e2e.cjs` against a fork.
