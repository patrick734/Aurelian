// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";

import {AurelianToken} from "../src/AurelianToken.sol";
import {NavOracle} from "../src/NavOracle.sol";
import {AurelianFund} from "../src/AurelianFund.sol";
import {PropertyRegistry} from "../src/PropertyRegistry.sol";
import {StakedAurelian} from "../src/StakedAurelian.sol";
import {IncomeRouter} from "../src/IncomeRouter.sol";
import {AllowList} from "../src/AllowList.sol";
import {AureDrop} from "../src/AureDrop.sol";
import {AurelianGovernor} from "../src/AurelianGovernor.sol";

/// @notice Deploys all of Aurelian in one go and writes the addresses to deployments/<chain>.json.
///   CONFIG=config/mainnet.json forge script script/Deploy.s.sol --rpc-url ink --broadcast --account <name>
/// The deployer wires everything up, then hands ownership to `addresses.owner`, which must call
/// acceptOwnership() on each contract (printed at the end) unless it is the deployer itself.
/// No NAV is posted and no property is listed: minting stays closed until the owner posts the first NAV.
contract Deploy is Script {
    struct Out {
        AurelianToken aure;
        NavOracle oracle;
        AurelianFund fund;
        PropertyRegistry registry;
        StakedAurelian staking;
        IncomeRouter router;
        AllowList allow;
        AureDrop drop;
        TimelockController timelock;
        AurelianGovernor governor;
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

        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        o = deploy(me);
        handOver(o, me, owner);
        vm.stopBroadcast();

        write(o);
    }

    function deploy(address me) internal returns (Out memory o) {
        IERC20 usdt0 = IERC20(a(".addresses.usdt0"));
        o.aure = new AurelianToken(usdt0, me);
        o.oracle = new NavOracle(me, u(".nav.maxChangeBps"), u(".nav.maxAgeSeconds"));
        o.staking = new StakedAurelian(o.aure);
        o.router = new IncomeRouter(
            o.aure, o.staking, me, a(".addresses.treasury"), u(".income.managementBps"), u(".income.boostBps"), u(".income.stakerFeeBps")
        );
        o.fund = new AurelianFund(
            o.aure, usdt0, o.oracle, me, a(".addresses.custodian"), address(o.router), a(".addresses.guardian")
        );
        o.registry = new PropertyRegistry(me);
        o.allow = new AllowList(me);
        o.drop = new AureDrop(o.aure, me);

        o.aure.setFund(address(o.fund));
        o.aure.setDistributor(address(o.router), true);
        o.aure.setExcluded(address(o.fund), true); // the redemption queue
        o.aure.setExcluded(address(o.drop), true); // rewards waiting to be claimed
        o.router.setPayer(a(".addresses.custodian"), true);
        o.fund.setFees(u(".fund.mintFeeBps"), u(".fund.redeemFeeBps"));
        o.fund.setLimits(u(".fund.supplyCap"), u(".fund.minDeposit"));

        address valuer = a(".nav.valuer");
        if (valuer != address(0)) {
            string memory name = vm.parseJsonString(cfg, ".nav.valuerName");
            o.oracle.setValuer(valuer, name);
            o.registry.setAttester(valuer, name);
        }

        // protocol contracts are pre-approved in case the allowlist is ever switched on
        address[] memory ok = new address[](4);
        (ok[0], ok[1], ok[2], ok[3]) = (address(o.fund), address(o.staking), address(o.drop), address(o.router));
        o.allow.setAllowed(ok, true);

        // governance: stAURE votes, a timelock that anyone can execute once it has passed
        address[] memory none = new address[](0);
        address[] memory anyone = new address[](1);
        o.timelock = new TimelockController(u(".governance.timelockDelay"), none, anyone, me);
        o.governor = new AurelianGovernor(o.staking, o.timelock, u(".governance.proposalThreshold"));
        o.timelock.grantRole(o.timelock.PROPOSER_ROLE(), address(o.governor));
        o.timelock.grantRole(o.timelock.CANCELLER_ROLE(), address(o.governor));
        o.timelock.renounceRole(o.timelock.DEFAULT_ADMIN_ROLE(), me);
    }

    function handOver(Out memory o, address me, address owner) internal {
        if (owner == me) return;
        o.aure.transferOwnership(owner);
        o.oracle.transferOwnership(owner);
        o.fund.transferOwnership(owner);
        o.registry.transferOwnership(owner);
        o.router.transferOwnership(owner);
        o.allow.transferOwnership(owner);
        o.drop.transferOwnership(owner);
    }

    function write(Out memory o) internal {
        string memory k = "d";
        vm.serializeAddress(k, "AurelianToken", address(o.aure));
        vm.serializeAddress(k, "NavOracle", address(o.oracle));
        vm.serializeAddress(k, "AurelianFund", address(o.fund));
        vm.serializeAddress(k, "PropertyRegistry", address(o.registry));
        vm.serializeAddress(k, "StakedAurelian", address(o.staking));
        vm.serializeAddress(k, "IncomeRouter", address(o.router));
        vm.serializeAddress(k, "AllowList", address(o.allow));
        vm.serializeAddress(k, "AureDrop", address(o.drop));
        vm.serializeAddress(k, "Timelock", address(o.timelock));
        vm.serializeAddress(k, "Governor", address(o.governor));
        string memory json = vm.serializeUint(k, "deployBlock", block.number);
        vm.createDir("deployments", true); // git does not keep the empty folder in a fresh clone
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        vm.writeJson(json, path);
        console2.log("wrote", path);
        console2.log("Owner: call acceptOwnership() on AURE, NavOracle, Fund, Registry, IncomeRouter, AllowList, AureDrop");
        console2.log("Then post the first NAV with NavOracle.postByOwner(nav, reportHash, reportURI) to open minting.");
    }
}
