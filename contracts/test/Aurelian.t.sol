// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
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

contract TestUSD is ERC20 {
    constructor() ERC20("Test USD", "tUSD") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

/// Sets up the whole protocol the way the deploy script does. The fork test reuses it with real USDT0.
abstract contract AurelianSetup is Test {
    IERC20 usd;
    AurelianToken aure;
    NavOracle oracle;
    AurelianFund fund;
    PropertyRegistry registry;
    StakedAurelian staking;
    IncomeRouter router;
    AllowList allow;
    AureDrop drop;

    address owner = makeAddr("owner");
    address custodian = makeAddr("custodian"); // the property company
    address treasury = makeAddr("treasury");
    address guardian = makeAddr("guardian");
    address valuer = makeAddr("valuer");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address pool = makeAddr("pool");

    uint256 constant NAV0 = 10e18; // $10.00

    function deployAll(IERC20 usd_) internal {
        usd = usd_;
        aure = new AurelianToken(usd, owner);
        oracle = new NavOracle(owner, 1000, 35 days);
        staking = new StakedAurelian(aure);
        router = new IncomeRouter(aure, staking, owner, treasury, 500, 2000, 5000);
        fund = new AurelianFund(aure, usd, oracle, owner, custodian, address(router), guardian);
        registry = new PropertyRegistry(owner);
        allow = new AllowList(owner);
        drop = new AureDrop(aure, owner);

        vm.startPrank(owner);
        aure.setFund(address(fund));
        aure.setDistributor(address(router), true);
        aure.setExcluded(address(fund), true);
        router.setPayer(custodian, true);
        fund.setFees(50, 50);
        oracle.setValuer(valuer, "Example Valuation Co.");
        oracle.postByOwner(NAV0, keccak256("report-0"), "ipfs://report-0");
        vm.stopPrank();
    }

    function give(address to, uint256 amount) internal virtual;

    function buy(address who, uint256 usdAmount) internal returns (uint256 out) {
        give(who, usdAmount);
        vm.startPrank(who);
        usd.approve(address(fund), usdAmount);
        out = fund.deposit(usdAmount, 0, who);
        vm.stopPrank();
    }

    function payRent(uint256 amount) internal {
        give(custodian, amount);
        vm.startPrank(custodian);
        usd.approve(address(router), amount);
        router.distributeRent(amount, uint64(block.timestamp - 30 days), uint64(block.timestamp));
        vm.stopPrank();
    }
}

contract AurelianTest is AurelianSetup {
    TestUSD tusd;

    function setUp() public {
        vm.warp(1_800_000_000);
        tusd = new TestUSD();
        deployAll(IERC20(address(tusd)));
    }

    function give(address to, uint256 amount) internal override {
        tusd.mint(to, amount);
    }

    // ------------------------------------------------------------------ mint at NAV

    function test_depositAtNav() public {
        uint256 out = buy(alice, 1000e6); // $1,000 at $10.00, 0.5% fee
        assertEq(out, 99.5e18);
        assertEq(aure.balanceOf(alice), 99.5e18);
        assertEq(usd.balanceOf(custodian), 995e6);
        assertEq(usd.balanceOf(address(router)), 5e6);
        assertEq(fund.totalDeposited(), 1000e6);
    }

    function test_depositNeedsFreshNav() public {
        vm.warp(block.timestamp + 36 days);
        give(alice, 100e6);
        vm.startPrank(alice);
        usd.approve(address(fund), 100e6);
        vm.expectRevert(NavOracle.NoNav.selector);
        fund.deposit(100e6, 0, alice);
        vm.stopPrank();
        assertFalse(fund.isOpen());
    }

    function test_depositSlippageAndCap() public {
        give(alice, 1000e6);
        vm.startPrank(alice);
        usd.approve(address(fund), 1000e6);
        vm.expectRevert(AurelianFund.Slippage.selector);
        fund.deposit(1000e6, 100e18, alice);
        vm.stopPrank();

        vm.prank(owner);
        fund.setLimits(50e18, 0);
        vm.startPrank(alice);
        vm.expectRevert(AurelianFund.OverCap.selector);
        fund.deposit(1000e6, 0, alice);
        vm.stopPrank();
    }

    function test_guardianPauseExpires() public {
        vm.prank(guardian);
        fund.pause();
        give(alice, 100e6);
        vm.startPrank(alice);
        usd.approve(address(fund), 100e6);
        vm.expectRevert(AurelianFund.IsPaused.selector);
        fund.deposit(100e6, 0, alice);
        vm.warp(block.timestamp + 72 hours);
        fund.deposit(100e6, 0, alice);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ NAV rules

    function test_valuerLimits() public {
        vm.startPrank(valuer);
        oracle.post(10.9e18, bytes32("r1"), "ipfs://r1"); // +9%
        vm.expectRevert(abi.encodeWithSelector(NavOracle.ChangeTooLarge.selector, 1100));
        oracle.post(12.1e18, bytes32("r2"), "ipfs://r2"); // +11%
        vm.stopPrank();

        vm.expectRevert(NavOracle.NotValuer.selector);
        vm.prank(alice);
        oracle.post(11e18, bytes32("x"), "x");

        vm.prank(owner);
        oracle.postByOwner(12.1e18, bytes32("r2"), "ipfs://r2");
        (uint256 nav,,) = oracle.latest();
        assertEq(nav, 12.1e18);
        assertEq(oracle.count(), 3);
    }

    // ------------------------------------------------------------------ rent

    function test_rentGoesToHoldersAndStakers() public {
        buy(alice, 1000e6); // 99.5 AURE
        buy(bob, 3000e6); // 298.5 AURE
        vm.startPrank(bob);
        aure.approve(address(staking), 99.5e18);
        staking.stake(99.5e18); // bob stakes a third of his AURE
        vm.stopPrank();

        payRent(1000e6);
        // 5% management (50) to treasury; 20% of the rest (190) to stakers; 760 to all holders
        assertEq(usd.balanceOf(treasury), 50e6);
        // alice holds 99.5 of 398 eligible AURE (fund excluded)
        assertApproxEqAbs(aure.claimableIncome(alice), 190e6, 2);
        assertApproxEqAbs(aure.claimableIncome(bob), 380e6, 2);
        assertApproxEqAbs(aure.claimableIncome(address(staking)), 190e6, 2);

        vm.prank(alice);
        assertApproxEqAbs(aure.claimIncome(alice), 190e6, 2);
        assertApproxEqAbs(usd.balanceOf(alice), 190e6, 2);

        // the staked AURE's own rent joins the 190 boost; all of it streams to bob over 30 days
        staking.harvest();
        vm.warp(block.timestamp + 30 days);
        vm.prank(bob);
        assertApproxEqAbs(staking.claim(), 380e6, 10);
    }

    function test_transferMovesFutureIncomeOnly() public {
        buy(alice, 1000e6);
        payRent(100e6);
        uint256 before = aure.claimableIncome(alice);
        vm.prank(alice);
        aure.transfer(bob, 50e18);
        assertEq(aure.claimableIncome(alice), before); // earned before the transfer stays with alice
        assertEq(aure.claimableIncome(bob), 0);
        payRent(100e6);
        assertApproxEqAbs(aure.claimableIncome(bob), uint256(95e6) * 50e18 / 99.5e18, 2); // bob holds 50 of 99.5
        assertApproxEqAbs(aure.claimableIncome(alice) - before, uint256(95e6) * 49.5e18 / 99.5e18, 2);
    }

    function test_excludedPoolEarnsNothing() public {
        buy(alice, 2000e6);
        vm.prank(owner);
        aure.setExcluded(pool, true);
        vm.prank(alice);
        aure.transfer(pool, 99.5e18); // half to a "pool"
        payRent(100e6);
        assertEq(aure.claimableIncome(pool), 0);
        assertApproxEqAbs(aure.claimableIncome(alice), 95e6, 2); // all holders' rent goes to alice
        assertEq(aure.excludedSupply(), 99.5e18);
    }

    function test_onlyPayerSendsRent() public {
        give(alice, 100e6);
        vm.startPrank(alice);
        usd.approve(address(router), 100e6);
        vm.expectRevert(IncomeRouter.NotPayer.selector);
        router.distributeRent(100e6, 1, 2);
        vm.stopPrank();
    }

    function test_feesToStakersAndTreasury() public {
        buy(alice, 1000e6); // 5 USDT0 fee in the router
        vm.startPrank(alice);
        aure.approve(address(staking), 10e18);
        staking.stake(10e18);
        vm.stopPrank();
        router.distributeFees();
        assertEq(usd.balanceOf(treasury), 2.5e6);
        assertEq(staking.totalStreamed(), 2.5e6);
    }

    // ------------------------------------------------------------------ redemptions

    function test_redeemQueueInOrder() public {
        buy(alice, 1000e6); // 99.5 AURE
        buy(bob, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(fund), 99.5e18);
        fund.requestRedeem(99.5e18);
        vm.stopPrank();
        vm.startPrank(bob);
        aure.approve(address(fund), 99.5e18);
        fund.requestRedeem(99.5e18);
        vm.stopPrank();
        assertEq(fund.queued(), 199e18);

        // the custodian sends back enough for one request (995 at $10.00)
        give(address(fund), 1000e6);
        assertEq(fund.processRedemptions(10), 1);
        assertEq(fund.head(), 1);
        assertEq(fund.claimable(alice), 990.025e6); // 995 minus 0.5%
        assertEq(fund.claimable(bob), 0);
        assertEq(aure.totalSupply(), 99.5e18 + 99.5e18 - 99.5e18);

        vm.prank(alice);
        fund.claim();
        assertEq(usd.balanceOf(alice), 990.025e6);

        // a NAV rise is paid at the new NAV
        vm.prank(valuer);
        oracle.post(10.5e18, bytes32("r"), "r");
        give(address(fund), 1100e6);
        assertEq(fund.processRedemptions(10), 1);
        assertEq(fund.claimable(bob), 1039.52625e6); // 99.5 * 10.5 = 1044.75, minus 0.5%
    }

    function test_cancelRedeem() public {
        buy(alice, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(fund), 50e18);
        uint256 id = fund.requestRedeem(50e18);
        fund.cancelRedeem(id);
        vm.expectRevert(AurelianFund.AlreadyDone.selector);
        fund.cancelRedeem(id);
        vm.stopPrank();
        assertEq(aure.balanceOf(alice), 99.5e18);
        give(address(fund), 1000e6);
        assertEq(fund.processRedemptions(10), 0); // cancelled requests are skipped
    }

    function test_queuedAureEarnsNoRent() public {
        buy(alice, 1000e6);
        buy(bob, 1000e6);
        vm.startPrank(bob);
        aure.approve(address(fund), 99.5e18);
        fund.requestRedeem(99.5e18);
        vm.stopPrank();
        payRent(100e6);
        assertApproxEqAbs(aure.claimableIncome(alice), 95e6, 2);
    }

    // ------------------------------------------------------------------ staking

    function test_cooldown() public {
        buy(alice, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(staking), 50e18);
        staking.stake(50e18);
        assertEq(staking.getVotes(alice), 50e18);
        staking.startCooldown(50e18);
        assertEq(staking.getVotes(alice), 0);
        vm.expectRevert(StakedAurelian.NotReady.selector);
        staking.withdraw();
        vm.warp(block.timestamp + 7 days);
        staking.withdraw();
        vm.stopPrank();
        assertEq(aure.balanceOf(alice), 99.5e18);
    }

    function test_streamWaitsForStakers() public {
        give(address(this), 300e6);
        usd.approve(address(staking), 300e6);
        staking.addReward(300e6); // nobody staking yet
        vm.warp(block.timestamp + 10 days);
        buy(alice, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(staking), 10e18);
        staking.stake(10e18);
        vm.warp(block.timestamp + 30 days);
        assertApproxEqAbs(staking.claim(), 300e6, 10); // nothing was lost while nobody staked
        vm.stopPrank();
    }

    function test_stakeNotTransferable() public {
        buy(alice, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(staking), 10e18);
        staking.stake(10e18);
        vm.expectRevert(StakedAurelian.NonTransferable.selector);
        staking.transfer(bob, 1e18);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ allowlist

    function test_allowListWhenOn() public {
        buy(alice, 1000e6); // before the list is on
        vm.startPrank(owner);
        address[] memory a = new address[](3);
        (a[0], a[1], a[2]) = (address(fund), address(staking), alice);
        allow.setAllowed(a, true);
        aure.setCompliance(address(allow));
        vm.stopPrank();

        vm.prank(alice);
        vm.expectRevert(AurelianToken.TransferNotAllowed.selector);
        aure.transfer(bob, 1e18);

        give(bob, 100e6);
        vm.startPrank(bob);
        usd.approve(address(fund), 100e6);
        vm.expectRevert(AurelianFund.NotAllowed.selector);
        fund.deposit(100e6, 0, bob);
        vm.stopPrank();

        vm.prank(alice);
        aure.approve(address(staking), 1e18);
        vm.prank(alice);
        staking.stake(1e18); // alice -> staking is allowed
    }

    // ------------------------------------------------------------------ properties

    function test_registry() public {
        vm.prank(owner);
        uint256 id = registry.list("Example House", "Lisbon, Portugal", PropertyRegistry.Kind.Residential, "ipfs://docs", keccak256("docs"), "ipfs://photo");
        vm.prank(owner);
        registry.setAttester(valuer, "Example Valuation Co.");
        vm.prank(valuer);
        registry.submitReport(id, uint64(block.timestamp - 30 days), uint64(block.timestamp), 9500, 2_000_000e6, 12_000e6, 3_000e6, keccak256("r"), "ipfs://r");
        PropertyRegistry.Report memory r = registry.latestReport(id);
        assertEq(r.occupancyBps, 9500);
        assertEq(r.attester, valuer);
        assertEq(registry.property(id).imageURI, "ipfs://photo");
        vm.prank(owner);
        registry.setImage(id, "ipfs://photo2");
        assertEq(registry.property(id).imageURI, "ipfs://photo2");
        vm.expectRevert();
        vm.prank(alice);
        registry.setImage(id, "x");

        vm.expectRevert(PropertyRegistry.NotAttester.selector);
        vm.prank(alice);
        registry.submitReport(id, 1, 2, 0, 0, 0, 0, 0, "");
    }

    // ------------------------------------------------------------------ rewards drop

    function test_dropCumulative() public {
        buy(alice, 1000e6);
        vm.prank(alice);
        aure.transfer(address(drop), 10e18); // stands in for the treasury funding it
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(bob, uint256(4e18)))));
        vm.prank(owner);
        drop.proposeRoot(leaf, "ipfs://list"); // a one-entry tree: the root is the leaf
        vm.expectRevert(AureDrop.TooEarly.selector);
        drop.activateRoot();
        vm.warp(block.timestamp + 48 hours);
        drop.activateRoot();
        drop.claim(bob, 4e18, new bytes32[](0));
        assertEq(aure.balanceOf(bob), 4e18);
        vm.expectRevert(AureDrop.NothingToClaim.selector);
        drop.claim(bob, 4e18, new bytes32[](0));
    }

    // ------------------------------------------------------------------ governance

    function test_governorReadsStakedVotes() public {
        TimelockController tl = new TimelockController(2 days, new address[](0), new address[](0), address(this));
        AurelianGovernor gov = new AurelianGovernor(staking, tl, 1e18);
        buy(alice, 1000e6);
        vm.startPrank(alice);
        aure.approve(address(staking), 20e18);
        staking.stake(20e18);
        vm.stopPrank();
        vm.warp(block.timestamp + 1);
        assertEq(gov.getVotes(alice, block.timestamp - 1), 20e18);
        assertEq(gov.quorum(block.timestamp - 1), 1e18); // 5% of 20
    }

    // ------------------------------------------------------------------ fuzz

    /// Holders can never claim more rent than was paid in.
    function testFuzz_incomeNeverOverpays(uint96 a, uint96 b, uint64 rent1, uint64 rent2, uint96 moved) public {
        uint256 ua = bound(a, 10e6, 1e12);
        uint256 ub = bound(b, 10e6, 1e12);
        buy(alice, ua);
        buy(bob, ub);
        payRent(bound(rent1, 1e6, 1e12));
        uint256 m = bound(moved, 0, aure.balanceOf(alice));
        vm.prank(alice);
        aure.transfer(bob, m);
        payRent(bound(rent2, 1e6, 1e12));
        uint256 owed = aure.claimableIncome(alice) + aure.claimableIncome(bob) + aure.claimableIncome(address(staking));
        assertLe(owed, aure.totalIncome());
        assertGe(owed + 4, aure.totalIncome()); // rounding dust only
        assertLe(owed, usd.balanceOf(address(aure)));
    }
}
