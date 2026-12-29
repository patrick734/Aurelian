// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {AurelianToken} from "./AurelianToken.sol";
import {StakedAurelian} from "./StakedAurelian.sol";

/// @title IncomeRouter
/// @notice Where Aurelian's money comes in and gets shared out, all in USDT0.
///         Rent: the property company sends each period's net rent here. A management fee (if any) goes
///         to the treasury, the boost share goes to stAURE stakers, and the rest goes to every AURE holder.
///         Fees: mint and redeem fees from the fund land here; `distributeFees` sends the stakers' share to
///         stAURE and the rest to the treasury.
contract IncomeRouter is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_MANAGEMENT_BPS = 2000; // 20% of rent
    uint256 public constant MAX_BOOST_BPS = 5000; // 50% of rent after fees

    struct Distribution {
        uint64 time;
        uint64 periodStart;
        uint64 periodEnd;
        uint128 amount;
        uint128 managementFee;
        uint128 toHolders;
        uint128 toStakers;
    }

    AurelianToken public immutable aure;
    StakedAurelian public immutable staking;
    IERC20 public immutable usdt0;

    address public treasury;
    uint256 public managementBps;
    uint256 public boostBps;
    uint256 public stakerFeeBps;
    mapping(address => bool) public payers; // who may send rent (the property company)

    Distribution[] internal distributions;

    event RentDistributed(uint256 indexed index, uint256 amount, uint256 managementFee, uint256 toHolders, uint256 toStakers);
    event FeesDistributed(uint256 toStakers, uint256 toTreasury);
    event PayerSet(address payer, bool allowed);
    event SplitSet(uint256 managementBps, uint256 boostBps, uint256 stakerFeeBps);
    event TreasurySet(address treasury);

    error NotPayer();
    error ZeroAmount();
    error BadSplit();
    error BadPeriod();
    error ZeroAddress();

    constructor(
        AurelianToken aure_,
        StakedAurelian staking_,
        address owner_,
        address treasury_,
        uint256 managementBps_,
        uint256 boostBps_,
        uint256 stakerFeeBps_
    ) Ownable(owner_) {
        aure = aure_;
        staking = staking_;
        usdt0 = aure_.income();
        _setTreasury(treasury_);
        _setSplit(managementBps_, boostBps_, stakerFeeBps_);
    }

    // ------------------------------------------------------------------ views

    function distributionCount() external view returns (uint256) {
        return distributions.length;
    }

    function distribution(uint256 i) external view returns (Distribution memory) {
        return distributions[i];
    }

    // ------------------------------------------------------------------ rent

    /// @notice Pulls `amount` USDT0 of net rent for [periodStart, periodEnd) from the payer and shares it.
    function distributeRent(uint256 amount, uint64 periodStart, uint64 periodEnd) external nonReentrant {
        if (!payers[msg.sender]) revert NotPayer();
        if (amount == 0) revert ZeroAmount();
        if (periodEnd <= periodStart || periodEnd > block.timestamp) revert BadPeriod();
        usdt0.safeTransferFrom(msg.sender, address(this), amount);

        uint256 fee = (amount * managementBps) / 10_000;
        uint256 rest = amount - fee;
        uint256 toStakers = staking.totalSupply() > 0 ? (rest * boostBps) / 10_000 : 0;
        uint256 toHolders = rest - toStakers;

        if (fee > 0) usdt0.safeTransfer(treasury, fee);
        if (toStakers > 0) {
            usdt0.forceApprove(address(staking), toStakers);
            staking.addReward(toStakers);
        }
        usdt0.forceApprove(address(aure), toHolders);
        aure.distributeIncome(toHolders);

        distributions.push(
            Distribution(
                uint64(block.timestamp),
                periodStart,
                periodEnd,
                uint128(amount),
                uint128(fee),
                uint128(toHolders),
                uint128(toStakers)
            )
        );
        emit RentDistributed(distributions.length - 1, amount, fee, toHolders, toStakers);
    }

    // ------------------------------------------------------------------ fees

    /// @notice Shares the fees held here: `stakerFeeBps` to stAURE (if anyone stakes), the rest to the treasury.
    function distributeFees() external nonReentrant {
        uint256 bal = usdt0.balanceOf(address(this));
        if (bal == 0) revert ZeroAmount();
        uint256 toStakers = staking.totalSupply() > 0 ? (bal * stakerFeeBps) / 10_000 : 0;
        if (toStakers > 0) {
            usdt0.forceApprove(address(staking), toStakers);
            staking.addReward(toStakers);
        }
        usdt0.safeTransfer(treasury, bal - toStakers);
        emit FeesDistributed(toStakers, bal - toStakers);
    }

    // ------------------------------------------------------------------ admin

    function setPayer(address p, bool allowed) external onlyOwner {
        payers[p] = allowed;
        emit PayerSet(p, allowed);
    }

    function setSplit(uint256 managementBps_, uint256 boostBps_, uint256 stakerFeeBps_) external onlyOwner {
        _setSplit(managementBps_, boostBps_, stakerFeeBps_);
    }

    function setTreasury(address t) external onlyOwner {
        _setTreasury(t);
    }

    function _setSplit(uint256 m, uint256 b, uint256 s) private {
        if (m > MAX_MANAGEMENT_BPS || b > MAX_BOOST_BPS || s > 10_000) revert BadSplit();
        managementBps = m;
        boostBps = b;
        stakerFeeBps = s;
        emit SplitSet(m, b, s);
    }

    function _setTreasury(address t) private {
        if (t == address(0)) revert ZeroAddress();
        treasury = t;
        emit TreasurySet(t);
    }
}
