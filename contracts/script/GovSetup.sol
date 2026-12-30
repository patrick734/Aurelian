// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

import {StakedAurelian} from "../src/StakedAurelian.sol";
import {IncomeRouter} from "../src/IncomeRouter.sol";
import {AurelianGovernor} from "../src/AurelianGovernor.sol";

/// @notice Sets up stAURE governance and hands the IncomeRouter to it, so the management fee, the
///         treasury and who may send rent can only change by a vote plus the timelock delay.
///
/// The router uses two-step ownership, so the timelock itself has to call acceptOwnership(). To do that
/// without a vote, the timelock starts with a zero delay and `me` as its only proposer and executor:
/// `me` schedules and runs acceptOwnership() and then updateDelay(delay) through it, hands the proposer
/// and canceller roles to the governor, opens execution to anyone, and gives up every role it held.
/// When this returns, `me` has no power over the timelock or the router.
abstract contract GovSetup {
    bytes32 internal constant SALT_ROUTER = keccak256("aurelian.gov.router");
    bytes32 internal constant SALT_DELAY = keccak256("aurelian.gov.delay");

    function _governance(StakedAurelian staking, IncomeRouter router, address me, uint256 threshold, uint256 delay)
        internal
        returns (TimelockController tl, AurelianGovernor gov)
    {
        address[] memory only = new address[](1);
        only[0] = me;
        tl = new TimelockController(0, only, only, me);
        gov = new AurelianGovernor(staking, tl, threshold);

        router.transferOwnership(address(tl));
        bytes memory accept = abi.encodeCall(Ownable2Step.acceptOwnership, ());
        tl.schedule(address(router), 0, accept, bytes32(0), SALT_ROUTER, 0);
        tl.execute(address(router), 0, accept, bytes32(0), SALT_ROUTER);

        bytes memory setDelay = abi.encodeCall(TimelockController.updateDelay, (delay));
        tl.schedule(address(tl), 0, setDelay, bytes32(0), SALT_DELAY, 0);
        tl.execute(address(tl), 0, setDelay, bytes32(0), SALT_DELAY);

        tl.grantRole(tl.PROPOSER_ROLE(), address(gov));
        tl.grantRole(tl.CANCELLER_ROLE(), address(gov));
        tl.grantRole(tl.EXECUTOR_ROLE(), address(0)); // anyone may execute a proposal once it has passed and waited
        tl.revokeRole(tl.PROPOSER_ROLE(), me);
        tl.revokeRole(tl.CANCELLER_ROLE(), me);
        tl.revokeRole(tl.EXECUTOR_ROLE(), me);
        tl.renounceRole(tl.DEFAULT_ADMIN_ROLE(), me);

        require(router.owner() == address(tl), "router not handed over");
        require(tl.getMinDelay() == delay, "delay not set");
        require(
            !tl.hasRole(tl.DEFAULT_ADMIN_ROLE(), me) && !tl.hasRole(tl.PROPOSER_ROLE(), me)
                && !tl.hasRole(tl.CANCELLER_ROLE(), me) && !tl.hasRole(tl.EXECUTOR_ROLE(), me),
            "deployer still holds a timelock role"
        );
    }
}
