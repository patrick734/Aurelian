// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AurelianSetup} from "./Aurelian.t.sol";

/// The same flows against Ink mainnet's real USDT0. Run with: forge test --match-contract Fork
contract ForkTest is AurelianSetup {
    IERC20 constant USDT0 = IERC20(0x0200C29006150606B650577BBE7B6248F58470c1);

    function setUp() public {
        vm.createSelectFork("ink");
        deployAll(USDT0);
    }

    function give(address to, uint256 amount) internal override {
        deal(address(USDT0), to, USDT0.balanceOf(to) + amount);
    }

    function test_fork_fullCycle() public {
        buy(alice, 25_000e18);
        buy(bob, 75_000e18);
        stake(alice, 25_000e18);
        stake(bob, 75_000e18);

        payRent(800e6); // a month's net rent
        assertEq(USDT0.balanceOf(treasury), 40e6); // 5% management fee
        vm.warp(vm.getBlockTimestamp() + 30 days);
        vm.prank(alice);
        assertApproxEqAbs(staking.claim(), 190e6, 2); // a quarter of 760
        vm.prank(bob);
        assertApproxEqAbs(staking.claim(), 570e6, 2);

        // bob leaves; alice keeps earning everything that follows
        vm.prank(bob);
        staking.startCooldown(75_000e18);
        payRent(400e6);
        vm.warp(vm.getBlockTimestamp() + 30 days);
        vm.prank(bob);
        staking.withdraw();
        assertEq(IERC20(address(aure)).balanceOf(bob), 75_000e18);
        vm.prank(alice);
        assertApproxEqAbs(staking.claim(), 380e6, 2);
    }
}
