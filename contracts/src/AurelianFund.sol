// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {AurelianToken, ICompliance} from "./AurelianToken.sol";
import {NavOracle} from "./NavOracle.sol";

/// @title AurelianFund
/// @notice Mints AURE for USDT0 at NAV and buys it back through a first-in, first-out queue.
///         Deposits go straight to the custodian (the property company's wallet), which uses them to
///         buy and run the buildings. Redemptions are paid from USDT0 the custodian sends back to this
///         contract, at the NAV current when each request is paid. Anyone can trigger payouts.
contract AurelianFund is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_FEE_BPS = 100; // 1%
    uint256 public constant GUARDIAN_PAUSE = 72 hours;
    uint256 private constant SCALE = 1e30; // 1e18 (NAV) * 1e12 (18 - 6 decimals)

    struct Request {
        address owner;
        uint128 amount;
        uint64 time;
        bool done;
    }

    AurelianToken public immutable aure;
    IERC20 public immutable usdt0;
    NavOracle public immutable oracle;

    address public custodian;
    address public feeRecipient;
    address public guardian;
    uint256 public mintFeeBps;
    uint256 public redeemFeeBps;
    uint256 public supplyCap; // 0 = no cap
    uint256 public minDeposit; // in USDT0
    uint256 public pausedUntil; // guardian pause
    bool public paused; // owner pause

    Request[] public requests;
    uint256 public head; // next request to pay
    uint256 public queued; // AURE waiting in the queue
    mapping(address => uint256) public claimable; // USDT0 ready to claim
    uint256 public totalClaimable;
    uint256 public totalDeposited;
    uint256 public totalRedeemed;

    event Deposited(address indexed from, address indexed to, uint256 usdt, uint256 fee, uint256 aure, uint256 nav);
    event RedeemRequested(uint256 indexed id, address indexed owner, uint256 aure);
    event RedeemCancelled(uint256 indexed id, address indexed owner, uint256 aure);
    event RedeemPaid(uint256 indexed id, address indexed owner, uint256 aure, uint256 usdt, uint256 fee, uint256 nav);
    event Claimed(address indexed owner, uint256 usdt);
    event Paused(address by, uint256 until);
    event ConfigSet();

    error IsPaused();
    error ZeroAmount();
    error BelowMinimum();
    error Slippage();
    error OverCap();
    error NotAllowed();
    error NotOwnerOfRequest();
    error AlreadyDone();
    error BadFee();
    error NotGuardian();
    error ZeroAddress();

    constructor(
        AurelianToken aure_,
        IERC20 usdt0_,
        NavOracle oracle_,
        address owner_,
        address custodian_,
        address feeRecipient_,
        address guardian_
    ) Ownable(owner_) {
        if (custodian_ == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        aure = aure_;
        usdt0 = usdt0_;
        oracle = oracle_;
        custodian = custodian_;
        feeRecipient = feeRecipient_;
        guardian = guardian_;
    }

    modifier whenOpen() {
        if (paused || block.timestamp < pausedUntil) revert IsPaused();
        _;
    }

    // ------------------------------------------------------------------ views

    function isOpen() public view returns (bool) {
        return !paused && block.timestamp >= pausedUntil && oracle.isFresh();
    }

    function previewDeposit(uint256 usdt) public view returns (uint256 aureOut, uint256 fee) {
        uint256 nav = oracle.freshNav();
        fee = (usdt * mintFeeBps) / 10_000;
        aureOut = ((usdt - fee) * SCALE) / nav;
    }

    function previewRedeem(uint256 aureIn) public view returns (uint256 usdt, uint256 fee) {
        uint256 nav = oracle.freshNav();
        uint256 gross = (aureIn * nav) / SCALE;
        fee = (gross * redeemFeeBps) / 10_000;
        usdt = gross - fee;
    }

    /// @notice USDT0 here that is not yet owed to anyone: what the next payouts can use.
    function buffer() public view returns (uint256) {
        return usdt0.balanceOf(address(this)) - totalClaimable;
    }

    function requestCount() external view returns (uint256) {
        return requests.length;
    }

    // ------------------------------------------------------------------ mint

    function deposit(uint256 usdt, uint256 minAure, address to) external nonReentrant whenOpen returns (uint256 out) {
        if (usdt == 0) revert ZeroAmount();
        if (usdt < minDeposit) revert BelowMinimum();
        if (to == address(0)) revert ZeroAddress();
        uint256 fee;
        (out, fee) = previewDeposit(usdt);
        if (out == 0 || out < minAure) revert Slippage();
        if (supplyCap != 0 && aure.totalSupply() + out > supplyCap) revert OverCap();
        address c = aure.compliance();
        if (c != address(0) && !ICompliance(c).canTransfer(address(this), to, out)) revert NotAllowed();

        if (fee > 0) usdt0.safeTransferFrom(msg.sender, feeRecipient, fee);
        usdt0.safeTransferFrom(msg.sender, custodian, usdt - fee);
        aure.mint(to, out);
        totalDeposited += usdt;
        emit Deposited(msg.sender, to, usdt, fee, out, oracle.freshNav());
    }

    // ------------------------------------------------------------------ redeem

    /// @notice Joins the queue with `amount` AURE. It stops earning income from now on.
    function requestRedeem(uint256 amount) external nonReentrant whenOpen returns (uint256 id) {
        if (amount == 0 || amount > type(uint128).max) revert ZeroAmount();
        IERC20(address(aure)).safeTransferFrom(msg.sender, address(this), amount);
        id = requests.length;
        requests.push(Request(msg.sender, uint128(amount), uint64(block.timestamp), false));
        queued += amount;
        emit RedeemRequested(id, msg.sender, amount);
    }

    function cancelRedeem(uint256 id) external nonReentrant {
        Request storage r = requests[id];
        if (r.owner != msg.sender) revert NotOwnerOfRequest();
        if (r.done) revert AlreadyDone();
        r.done = true;
        queued -= r.amount;
        IERC20(address(aure)).safeTransfer(msg.sender, r.amount);
        emit RedeemCancelled(id, msg.sender, r.amount);
    }

    /// @notice Pays up to `max` requests in order, at the current NAV, while the buffer lasts.
    function processRedemptions(uint256 max) external nonReentrant whenOpen returns (uint256 paid) {
        uint256 nav = oracle.freshNav();
        uint256 i = head;
        uint256 n = requests.length;
        uint256 avail = buffer();
        while (i < n && paid < max) {
            Request storage r = requests[i];
            if (!r.done) {
                uint256 gross = (uint256(r.amount) * nav) / SCALE;
                if (gross > avail) break;
                uint256 fee = (gross * redeemFeeBps) / 10_000;
                avail -= gross;
                r.done = true;
                queued -= r.amount;
                aure.burn(address(this), r.amount);
                claimable[r.owner] += gross - fee;
                totalClaimable += gross - fee;
                totalRedeemed += gross;
                if (fee > 0) usdt0.safeTransfer(feeRecipient, fee);
                emit RedeemPaid(i, r.owner, r.amount, gross - fee, fee, nav);
                ++paid;
            }
            ++i;
        }
        head = i;
    }

    function claim() external nonReentrant returns (uint256 amount) {
        amount = claimable[msg.sender];
        if (amount == 0) revert ZeroAmount();
        claimable[msg.sender] = 0;
        totalClaimable -= amount;
        usdt0.safeTransfer(msg.sender, amount);
        emit Claimed(msg.sender, amount);
    }

    // ------------------------------------------------------------------ admin

    function pause() external {
        if (msg.sender != guardian) revert NotGuardian();
        pausedUntil = block.timestamp + GUARDIAN_PAUSE;
        emit Paused(msg.sender, pausedUntil);
    }

    function setPaused(bool p) external onlyOwner {
        paused = p;
        if (!p) pausedUntil = 0;
        emit Paused(msg.sender, p ? type(uint256).max : 0);
    }

    function setFees(uint256 mintBps, uint256 redeemBps) external onlyOwner {
        if (mintBps > MAX_FEE_BPS || redeemBps > MAX_FEE_BPS) revert BadFee();
        mintFeeBps = mintBps;
        redeemFeeBps = redeemBps;
        emit ConfigSet();
    }

    function setLimits(uint256 cap, uint256 minDeposit_) external onlyOwner {
        supplyCap = cap;
        minDeposit = minDeposit_;
        emit ConfigSet();
    }

    function setAddresses(address custodian_, address feeRecipient_, address guardian_) external onlyOwner {
        if (custodian_ == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        custodian = custodian_;
        feeRecipient = feeRecipient_;
        guardian = guardian_;
        emit ConfigSet();
    }
}
