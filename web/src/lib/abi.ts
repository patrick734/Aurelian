import { parseAbi } from "viem";

export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function totalSupply() view returns (uint256)",
]);

export const oracleAbi = parseAbi([
  "struct Entry { uint128 nav; uint64 time; bytes32 reportHash; string reportURI; address by; }",
  "function count() view returns (uint256)",
  "function entry(uint256) view returns (Entry)",
  "function latest() view returns (uint256 nav, uint256 time, bytes32 reportHash)",
  "function isFresh() view returns (bool)",
  "function maxAge() view returns (uint256)",
  "function maxChangeBps() view returns (uint256)",
  "function valuers(address) view returns (string)",
]);

export const registryAbi = parseAbi([
  "struct Property { string name; string location; uint8 kind; string docsURI; bytes32 docsHash; string imageURI; uint64 listedAt; uint64 soldAt; }",
  "struct Report { uint64 periodStart; uint64 periodEnd; uint64 time; uint16 occupancyBps; uint128 valuation; uint128 grossRent; uint128 expenses; address attester; bytes32 reportHash; string reportURI; }",
  "function propertyCount() view returns (uint256)",
  "function property(uint256) view returns (Property)",
  "function reportCount(uint256) view returns (uint256)",
  "function report(uint256 id, uint256 i) view returns (Report)",
  "function latestReport(uint256) view returns (Report)",
  "function attesters(address) view returns (string)",
]);

export const stakingAbi = parseAbi([
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function rate() view returns (uint256)",
  "function streamEnd() view returns (uint256)",
  "function totalStreamed() view returns (uint256)",
  "function cooling() view returns (uint256)",
  "function earned(address) view returns (uint256)",
  "function unstakes(address) view returns (uint128 amount, uint64 readyAt)",
  "function getVotes(address) view returns (uint256)",
  "function stake(uint256 amount)",
  "function startCooldown(uint256 amount)",
  "function withdraw()",
  "function claim() returns (uint256)",
]);

export const routerAbi = parseAbi([
  "struct Distribution { uint64 time; uint64 periodStart; uint64 periodEnd; uint128 amount; uint128 managementFee; uint128 toStakers; }",
  "function distributionCount() view returns (uint256)",
  "function distribution(uint256) view returns (Distribution)",
  "function managementBps() view returns (uint256)",
  "function treasury() view returns (address)",
  "function owner() view returns (address)",
  "function setManagementFee(uint256 managementBps)",
  "function setTreasury(address treasury)",
  "function setPayer(address payer, bool allowed)",
]);

/** AurelianGovernor (OpenZeppelin Governor with GovernorStorage, timestamp clock). */
export const governorAbi = parseAbi([
  "function proposalCount() view returns (uint256)",
  "function proposalDetailsAt(uint256 index) view returns (uint256 proposalId, address[] targets, uint256[] values, bytes[] calldatas, bytes32 descriptionHash)",
  "function state(uint256 proposalId) view returns (uint8)",
  "function proposalVotes(uint256 proposalId) view returns (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes)",
  "function proposalSnapshot(uint256 proposalId) view returns (uint256)",
  "function proposalDeadline(uint256 proposalId) view returns (uint256)",
  "function proposalProposer(uint256 proposalId) view returns (address)",
  "function proposalEta(uint256 proposalId) view returns (uint256)",
  "function quorum(uint256 timepoint) view returns (uint256)",
  "function proposalThreshold() view returns (uint256)",
  "function votingDelay() view returns (uint256)",
  "function votingPeriod() view returns (uint256)",
  "function hasVoted(uint256 proposalId, address account) view returns (bool)",
  "function propose(address[] targets, uint256[] values, bytes[] calldatas, string description) returns (uint256)",
  "function castVote(uint256 proposalId, uint8 support) returns (uint256)",
  "function queue(uint256 proposalId)",
  "function execute(uint256 proposalId) payable",
  "event ProposalCreated(uint256 proposalId, address proposer, address[] targets, uint256[] values, string[] signatures, bytes[] calldatas, uint256 voteStart, uint256 voteEnd, string description)",
]);

export const timelockAbi = parseAbi([
  "function getMinDelay() view returns (uint256)",
  "function updateDelay(uint256 newDelay)",
]);

export const ownableAbi = parseAbi(["function owner() view returns (address)"]);
