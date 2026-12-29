import { createPublicClient, defineChain, http } from "viem";
import { CHAIN_ID, EXPLORER_URL, RPC_URL } from "./config";

export const ink = defineChain({
  id: CHAIN_ID,
  name: "Ink",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: "Ink Explorer", url: EXPLORER_URL } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});

export const client = createPublicClient({ chain: ink, transport: http(RPC_URL, { batch: true }) });
