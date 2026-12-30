// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";

import {StakedAurelian} from "../src/StakedAurelian.sol";
import {IncomeRouter} from "../src/IncomeRouter.sol";
import {AurelianGovernor} from "../src/AurelianGovernor.sol";
import {GovSetup} from "./GovSetup.sol";

/// @notice Replaces the first governor and timelock (which owned nothing) with a governor that keeps its
/// proposals on-chain, and hands the IncomeRouter to the new timelock. Run by the router's current owner:
///   forge script script/Governance.s.sol --rpc-url https://rpc-gel.inkonchain.com --account <name> --broadcast
/// Reads StakedAurelian and IncomeRouter from deployments/<DEPLOY_NAME or chain id>.json and writes the new
/// Governor and Timelock back into it.
contract Governance is Script, GovSetup {
    function run() external returns (TimelockController tl, AurelianGovernor gov) {
        string memory cfg = vm.readFile(vm.envOr("CONFIG", string("config/mainnet.json")));
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        string memory dep = vm.readFile(path);
        StakedAurelian staking = StakedAurelian(vm.parseJsonAddress(dep, ".StakedAurelian"));
        IncomeRouter router = IncomeRouter(vm.parseJsonAddress(dep, ".IncomeRouter"));
        require(address(router.staking()) == address(staking), "router and staking don't match");

        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        require(router.owner() == me, "run this from the IncomeRouter's owner");
        (tl, gov) = _governance(
            staking,
            router,
            me,
            vm.parseJsonUint(cfg, ".governance.proposalThreshold"),
            vm.parseJsonUint(cfg, ".governance.timelockDelay")
        );
        vm.stopBroadcast();

        vm.writeJson(vm.toString(address(gov)), path, ".Governor");
        vm.writeJson(vm.toString(address(tl)), path, ".Timelock");
        console2.log("Governor ", address(gov));
        console2.log("Timelock ", address(tl));
        console2.log("IncomeRouter owner is now the timelock; wrote", path);
    }
}
