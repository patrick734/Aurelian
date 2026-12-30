// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";

import {NavOracle} from "../src/NavOracle.sol";
import {PropertyRegistry} from "../src/PropertyRegistry.sol";
import {StakedAurelian} from "../src/StakedAurelian.sol";
import {IncomeRouter} from "../src/IncomeRouter.sol";
import {AureDrop} from "../src/AureDrop.sol";
import {AurelianGovernor} from "../src/AurelianGovernor.sol";
import {MockAURE, FeeOnTransferToken} from "./mocks/MockAURE.sol";
import {GovSetup} from "../script/GovSetup.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract TestUSD is ERC20 {
    constructor() ERC20("Test USD", "tUSD") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

/// Sets up the protocol the way the deploy script does, around a plain stand-in for the hookit.fun token.
/// The fork test reuses it with Ink's real USDT0.
abstract contract AurelianSetup is Test {
    IERC20 usd;
    IERC20 aure;
    NavOracle oracle;
    PropertyRegistry registry;
    StakedAurelian staking;
    IncomeRouter router;
    AureDrop drop;

    address owner = makeAddr("owner");
    address custodian = makeAddr("custodian"); // the property company
    address treasury = makeAddr("treasury");
    address valuer = makeAddr("valuer");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address market = makeAddr("market"); // holds the supply, as the hookit.fun pool would

    function deployAll(IERC20 usd_) internal {
        usd = usd_;
        aure = new MockAURE(market, 1_000_000_000e18);
        oracle = new NavOracle(owner, 1000, 35 days);
        staking = new StakedAurelian(aure, usd);
        router = new IncomeRouter(staking, owner, treasury, 500);
        registry = new PropertyRegistry(owner);
        drop = new AureDrop(aure, owner);

        vm.startPrank(owner);
        router.setPayer(custodian, true);
        oracle.setValuer(valuer, "Example Valuation Co.");
        oracle.postByOwner(2_000_000e18, keccak256("report-0"), "ipfs://report-0");
        vm.stopPrank();
    }

    function give(address to, uint256 amount) internal virtual;

    /// Someone buys AURE on the market.
    function buy(address who, uint256 amount) internal {
        vm.prank(market);
        aure.transfer(who, amount);
    }

    function stake(address who, uint256 amount) internal {
        vm.startPrank(who);
        aure.approve(address(staking), amount);
        staking.stake(amount);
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

contract AurelianTest is AurelianSetup, GovSetup {
    TestUSD tusd;

    function setUp() public {
        vm.warp(1_800_000_000);
        tusd = new TestUSD();
        deployAll(IERC20(address(tusd)));
    }

    function give(address to, uint256 amount) internal override {
        tusd.mint(to, amount);
    }

    // ------------------------------------------------------------------ rent

    function test_rentGoesToStakers() public {
        buy(alice, 1_000e18);
        buy(bob, 3_000e18);
        stake(alice, 1_000e18);
        stake(bob, 3_000e18);

        payRent(1_000e6);
        assertEq(usd.balanceOf(treasury), 50e6); // 5% management fee
        assertEq(staking.totalStreamed(), 950e6);
        IncomeRouter.Distribution memory d = router.distribution(0);
        assertEq(d.amount, 1_000e6);
        assertEq(d.toStakers, 950e6);

        vm.warp(vm.getBlockTimestamp() + 30 days);
        vm.prank(alice);
        assertApproxEqAbs(staking.claim(), 237.5e6, 2);
        vm.prank(bob);
        assertApproxEqAbs(staking.claim(), 712.5e6, 2);
    }

    function test_holdersWhoDontStakeEarnNothing() public {
        buy(alice, 1_000e18);
        buy(bob, 1_000e18);
        stake(bob, 1_000e18);
        payRent(100e6);
        vm.warp(vm.getBlockTimestamp() + 30 days);
        assertEq(staking.earned(alice), 0);
        assertApproxEqAbs(staking.earned(bob), 95e6, 2);
    }

    function test_rentStreamsOver30Days() public {
        buy(alice, 100e18);
        stake(alice, 100e18);
        payRent(300e6);
        vm.warp(vm.getBlockTimestamp() + 10 days);
        assertApproxEqAbs(staking.earned(alice), 95e6, 2); // a third of 285
        // a late staker only shares what streams after they join
        buy(bob, 100e18);
        stake(bob, 100e18);
        vm.warp(vm.getBlockTimestamp() + 20 days);
        assertApproxEqAbs(staking.earned(alice), 95e6 + 95e6, 4);
        assertApproxEqAbs(staking.earned(bob), 95e6, 4);
    }

    function test_onlyPayerSendsRent() public {
        give(alice, 100e6);
        vm.startPrank(alice);
        usd.approve(address(router), 100e6);
        vm.expectRevert(IncomeRouter.NotPayer.selector);
        router.distributeRent(100e6, 1, 2);
        vm.stopPrank();
    }

    function test_rentPeriodChecked() public {
        give(custodian, 100e6);
        vm.startPrank(custodian);
        usd.approve(address(router), 100e6);
        vm.expectRevert(IncomeRouter.BadPeriod.selector);
        router.distributeRent(100e6, 5, 5);
        vm.expectRevert(IncomeRouter.BadPeriod.selector);
        router.distributeRent(100e6, 1, uint64(block.timestamp + 1));
        vm.stopPrank();
    }

    function test_managementFeeCapped() public {
        vm.startPrank(owner);
        vm.expectRevert(IncomeRouter.FeeTooHigh.selector);
        router.setManagementFee(2001);
        router.setManagementFee(0);
        vm.stopPrank();
        buy(alice, 1e18);
        stake(alice, 1e18);
        payRent(100e6);
        assertEq(usd.balanceOf(treasury), 0);
        assertEq(staking.totalStreamed(), 100e6);
    }

    function test_streamWaitsForStakers() public {
        payRent(300e6); // nobody staking yet
        vm.warp(vm.getBlockTimestamp() + 10 days);
        buy(alice, 10e18);
        stake(alice, 10e18);
        vm.warp(vm.getBlockTimestamp() + 30 days);
        vm.prank(alice);
        assertApproxEqAbs(staking.claim(), 285e6, 10); // nothing was lost while nobody staked
    }

    // ------------------------------------------------------------------ staking

    function test_cooldown() public {
        buy(alice, 50e18);
        stake(alice, 50e18);
        assertEq(staking.getVotes(alice), 50e18);
        vm.startPrank(alice);
        staking.startCooldown(50e18);
        assertEq(staking.getVotes(alice), 0);
        vm.expectRevert(StakedAurelian.NotReady.selector);
        staking.withdraw();
        vm.warp(vm.getBlockTimestamp() + 7 days);
        staking.withdraw();
        vm.stopPrank();
        assertEq(aure.balanceOf(alice), 50e18);
    }

    function test_coolingEarnsNothing() public {
        buy(alice, 10e18);
        buy(bob, 10e18);
        stake(alice, 10e18);
        stake(bob, 10e18);
        vm.prank(alice);
        staking.startCooldown(10e18);
        payRent(100e6);
        vm.warp(vm.getBlockTimestamp() + 30 days);
        assertEq(staking.earned(alice), 0);
        assertApproxEqAbs(staking.earned(bob), 95e6, 2);
    }

    function test_stakeNotTransferable() public {
        buy(alice, 10e18);
        stake(alice, 10e18);
        vm.startPrank(alice);
        vm.expectRevert(StakedAurelian.NonTransferable.selector);
        staking.transfer(bob, 1e18);
        vm.expectRevert(StakedAurelian.NonTransferable.selector);
        staking.approve(bob, 1e18);
        vm.stopPrank();
    }

    function test_feeOnTransferTokenCreditsWhatArrives() public {
        FeeOnTransferToken fot = new FeeOnTransferToken(alice, 1_000e18);
        StakedAurelian s = new StakedAurelian(IERC20(address(fot)), usd);
        vm.startPrank(alice);
        fot.approve(address(s), 100e18);
        s.stake(100e18);
        assertEq(s.balanceOf(alice), 99e18);
        s.startCooldown(99e18);
        vm.warp(vm.getBlockTimestamp() + 7 days);
        s.withdraw();
        vm.stopPrank();
        assertEq(fot.balanceOf(address(s)), 0); // never short
    }

    function test_constructorChecks() public {
        vm.expectRevert(StakedAurelian.ZeroAddress.selector);
        new StakedAurelian(IERC20(address(0)), usd);
        vm.expectRevert(StakedAurelian.ZeroAddress.selector);
        new StakedAurelian(aure, aure);
    }

    // ------------------------------------------------------------------ valuations

    function test_valuerLimits() public {
        vm.startPrank(valuer);
        oracle.post(2_180_000e18, bytes32("r1"), "ipfs://r1"); // +9%
        vm.expectRevert(abi.encodeWithSelector(NavOracle.ChangeTooLarge.selector, 1100));
        oracle.post(2_419_800e18, bytes32("r2"), "ipfs://r2"); // +11%
        vm.stopPrank();

        vm.expectRevert(NavOracle.NotValuer.selector);
        vm.prank(alice);
        oracle.post(1e18, bytes32("x"), "x");

        vm.prank(owner);
        oracle.postByOwner(2_419_800e18, bytes32("r2"), "ipfs://r2");
        (uint256 nav,,) = oracle.latest();
        assertEq(nav, 2_419_800e18);
        assertEq(oracle.count(), 3);
        assertTrue(oracle.isFresh());
        vm.warp(vm.getBlockTimestamp() + 36 days);
        assertFalse(oracle.isFresh());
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
        buy(address(drop), 10e18); // stands in for the treasury funding it
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(bob, uint256(4e18)))));
        vm.prank(owner);
        drop.proposeRoot(leaf, "ipfs://list"); // a one-entry tree: the root is the leaf
        vm.expectRevert(AureDrop.TooEarly.selector);
        drop.activateRoot();
        vm.warp(vm.getBlockTimestamp() + 48 hours);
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
        buy(alice, 20e18);
        stake(alice, 20e18);
        vm.warp(vm.getBlockTimestamp() + 1);
        assertEq(gov.getVotes(alice, block.timestamp - 1), 20e18);
        assertEq(gov.quorum(block.timestamp - 1), 1e18); // 5% of 20
    }

    /// The router's owner hands it to a fresh timelock; after that only a vote can change the fee,
    /// the owner keeps no power, and proposals can be listed from the governor itself.
    function test_governanceRunsTheRouter() public {
        vm.prank(owner);
        router.transferOwnership(address(this)); // stand-in for the deployer running Governance.s.sol
        vm.prank(address(this));
        router.acceptOwnership();
        (TimelockController tl, AurelianGovernor gov) = _governance(staking, router, address(this), 1000e18, 2 days);

        assertEq(router.owner(), address(tl));
        assertEq(tl.getMinDelay(), 2 days);
        assertFalse(tl.hasRole(tl.DEFAULT_ADMIN_ROLE(), address(this)));
        assertTrue(tl.hasRole(tl.PROPOSER_ROLE(), address(gov)));
        assertTrue(tl.hasRole(tl.EXECUTOR_ROLE(), address(0)));
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        router.setManagementFee(1000);

        buy(alice, 5_000e18);
        stake(alice, 5_000e18);
        buy(bob, 500e18);
        stake(bob, 500e18);
        vm.warp(vm.getBlockTimestamp() + 1);

        address[] memory t = new address[](1);
        t[0] = address(router);
        uint256[] memory v = new uint256[](1);
        bytes[] memory c = new bytes[](1);
        c[0] = abi.encodeCall(IncomeRouter.setManagementFee, (200));
        string memory desc = "Set the management fee to 2%";

        vm.prank(bob); // 500 stAURE is under the 1,000 threshold
        vm.expectRevert();
        gov.propose(t, v, c, desc);

        vm.prank(alice);
        uint256 id = gov.propose(t, v, c, desc);
        assertEq(gov.proposalCount(), 1);
        (uint256 pid, address[] memory t2,, bytes[] memory c2, bytes32 dh) = gov.proposalDetailsAt(0);
        assertEq(pid, id);
        assertEq(t2[0], address(router));
        assertEq(keccak256(c2[0]), keccak256(c[0]));
        assertEq(dh, keccak256(bytes(desc)));

        vm.warp(vm.getBlockTimestamp() + 2 days + 1);
        assertEq(uint8(gov.state(id)), uint8(IGovernor.ProposalState.Active));
        vm.prank(alice);
        gov.castVote(id, 1);
        vm.prank(bob);
        gov.castVote(id, 0);
        vm.warp(vm.getBlockTimestamp() + 5 days + 1);
        assertEq(uint8(gov.state(id)), uint8(IGovernor.ProposalState.Succeeded));

        gov.queue(id);
        vm.expectRevert();
        gov.execute(id); // still in the 2-day timelock
        vm.warp(vm.getBlockTimestamp() + 2 days + 1);
        vm.prank(bob); // anyone can execute
        gov.execute(id);
        assertEq(router.managementBps(), 200);
        assertEq(uint8(gov.state(id)), uint8(IGovernor.ProposalState.Executed));
    }

    // ------------------------------------------------------------------ fuzz

    /// Stakers can never claim more rent than was streamed to them, and stAURE always holds enough.
    function testFuzz_rentNeverOverpays(uint96 a, uint96 b, uint64 rent1, uint64 rent2, uint32 gap) public {
        uint256 sa = bound(a, 1e18, 4e26);
        uint256 sb = bound(b, 1e18, 4e26);
        buy(alice, sa);
        buy(bob, sb);
        stake(alice, sa);
        payRent(bound(rent1, 1e6, 1e12));
        vm.warp(vm.getBlockTimestamp() + bound(gap, 0, 40 days));
        stake(bob, sb);
        payRent(bound(rent2, 1e6, 1e12));
        vm.warp(vm.getBlockTimestamp() + 31 days);
        uint256 owed = staking.earned(alice) + staking.earned(bob);
        assertLe(owed, staking.totalStreamed());
        assertGe(owed + 4, staking.totalStreamed()); // rounding dust only
        assertLe(owed, usd.balanceOf(address(staking)));
    }
}
