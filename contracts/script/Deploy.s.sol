// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";

import {NavOracle} from "../src/NavOracle.sol";
import {PropertyRegistry} from "../src/PropertyRegistry.sol";
import {StakedAurelian} from "../src/StakedAurelian.sol";
import {IncomeRouter} from "../src/IncomeRouter.sol";
import {AureDrop} from "../src/AureDrop.sol";
import {AurelianGovernor} from "../src/AurelianGovernor.sol";
import {GovSetup} from "./GovSetup.sol";

/// @notice Deploys Aurelian around the $AURE token launched on hookit.fun, and writes the addresses to
/// deployments/<chain>.json. Run it once $AURE exists:
///   CONFIG=config/mainnet.json forge script script/Deploy.s.sol --rpc-url ink --broadcast --account <name>
/// `addresses.aure` is the hookit.fun token. `addresses.registry` is the PropertyRegistry already on
/// Ink (it has no link to the token, so it is kept); leave it zero to deploy a new one.
/// The deployer wires everything up, then hands ownership to `addresses.owner`, which must call
/// acceptOwnership() on each contract (printed at the end) unless it is the deployer itself. The IncomeRouter
/// goes to the governance timelock instead (see GovSetup).
contract Deploy is Script, GovSetup {
    struct Out {
        IERC20 aure;
        NavOracle oracle;
        PropertyRegistry registry;
        StakedAurelian staking;
        IncomeRouter router;
        AureDrop drop;
        TimelockController timelock;
        AurelianGovernor governor;
        bool newRegistry;
    }

    string internal cfg;

    function a(string memory key) internal view returns (address) {
        return vm.parseJsonAddress(cfg, key);
    }

    function u(string memory key) internal view returns (uint256) {
        return vm.parseJsonUint(cfg, key);
    }

    function run() external returns (Out memory o) {
        cfg = vm.readFile(vm.envOr("CONFIG", string("config/mainnet.json")));
        address owner = a(".addresses.owner");
        require(owner != address(0) && a(".addresses.custodian") != address(0) && a(".addresses.treasury") != address(0), "fill in addresses");
        require(a(".addresses.usdt0").code.length > 0, "USDT0 not found on this chain");
        require(a(".addresses.aure").code.length > 0, "set addresses.aure to the hookit.fun $AURE token");
        address reg = a(".addresses.registry");
        require(reg == address(0) || reg.code.length > 0, "addresses.registry has no code on this chain");

        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        o = deploy(me);
        handOver(o, me, owner);
        vm.stopBroadcast();

        write(o);
    }

    function deploy(address me) internal returns (Out memory o) {
        o.aure = IERC20(a(".addresses.aure"));
        o.oracle = new NavOracle(me, u(".nav.maxChangeBps"), u(".nav.maxAgeSeconds"));
        o.staking = new StakedAurelian(o.aure, IERC20(a(".addresses.usdt0")));
        o.router = new IncomeRouter(o.staking, me, a(".addresses.treasury"), u(".income.managementBps"));
        address reg = a(".addresses.registry");
        o.newRegistry = reg == address(0);
        o.registry = o.newRegistry ? new PropertyRegistry(me) : PropertyRegistry(reg);
        o.drop = new AureDrop(o.aure, me);

        o.router.setPayer(a(".addresses.custodian"), true);

        address valuer = a(".nav.valuer");
        if (valuer != address(0)) {
            string memory name = vm.parseJsonString(cfg, ".nav.valuerName");
            o.oracle.setValuer(valuer, name);
            if (o.registry.owner() == me) o.registry.setAttester(valuer, name);
            else console2.log("Registry owner: call setAttester(valuer, name) on the PropertyRegistry");
        }

        // governance: stAURE votes; the IncomeRouter (fee, treasury, payers) belongs to the timelock
        (o.timelock, o.governor) =
            _governance(o.staking, o.router, me, u(".governance.proposalThreshold"), u(".governance.timelockDelay"));
    }

    function handOver(Out memory o, address me, address owner) internal {
        if (owner == me) return;
        o.oracle.transferOwnership(owner);
        if (o.newRegistry) o.registry.transferOwnership(owner);
        o.drop.transferOwnership(owner);
    }

    function write(Out memory o) internal {
        string memory k = "d";
        vm.serializeAddress(k, "AurelianToken", address(o.aure));
        vm.serializeAddress(k, "NavOracle", address(o.oracle));
        vm.serializeAddress(k, "PropertyRegistry", address(o.registry));
        vm.serializeAddress(k, "StakedAurelian", address(o.staking));
        vm.serializeAddress(k, "IncomeRouter", address(o.router));
        vm.serializeAddress(k, "AureDrop", address(o.drop));
        vm.serializeAddress(k, "Timelock", address(o.timelock));
        vm.serializeAddress(k, "Governor", address(o.governor));
        string memory json = vm.serializeUint(k, "deployBlock", block.number);
        vm.createDir("deployments", true); // git does not keep the empty folder in a fresh clone
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        vm.writeJson(json, path);
        console2.log("wrote", path);
        if (a(".addresses.owner") != msg.sender) console2.log("Owner: call acceptOwnership() on NavOracle, AureDrop (and PropertyRegistry if new)");
    }
}
