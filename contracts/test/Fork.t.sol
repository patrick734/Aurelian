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
        uint256 a = buy(alice, 5_000e6);
        uint256 b = buy(bob, 15_000e6);
        assertEq(a, 497.5e18);
        assertEq(USDT0.balanceOf(custodian), 19_900e6);

        vm.startPrank(bob);
        aure.approve(address(staking), b / 2);
        staking.stake(b / 2);
        vm.stopPrank();

        payRent(800e6); // a month's net rent
        vm.prank(alice);
        uint256 got = aure.claimIncome(alice);
        // 5% fee, 20% boost: holders get 608; alice holds 1/4 of eligible AURE
        assertApproxEqAbs(got, 152e6, 2);

        staking.harvest();
        vm.warp(block.timestamp + 30 days);
        vm.prank(bob);
        uint256 boosted = staking.claim();
        assertApproxEqAbs(boosted, 228e6 + 152e6, 10); // staked AURE is 37.5% of eligible: 228 of 608, plus the 152 boost

        // alice exits through the queue at a higher NAV
        vm.prank(valuer);
        oracle.post(10.4e18, bytes32("q2"), "ipfs://q2");
        vm.startPrank(alice);
        aure.approve(address(fund), a);
        fund.requestRedeem(a);
        vm.stopPrank();
        give(address(fund), 6_000e6); // the custodian funds the payout
        assertEq(fund.processRedemptions(5), 1);
        vm.prank(alice);
        uint256 out = fund.claim();
        assertEq(out, 5148.13e6); // 497.5 * 10.40 = 5174, minus 0.5%
    }
}
