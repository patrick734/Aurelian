// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {StakedAurelian} from "./StakedAurelian.sol";

/// @title IncomeRouter
/// @notice Where Aurelian's rent comes in and gets shared out, in USDT0. The property company sends each
///         period's net rent here. A management fee (if any, capped at 20%) goes to the treasury and the
///         rest goes to everyone staking AURE, streamed over 30 days by stAURE. Every payment is recorded
///         on-chain with the period it covers.
contract IncomeRouter is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_MANAGEMENT_BPS = 2000; // 20% of rent

    struct Distribution {
        uint64 time;
        uint64 periodStart;
        uint64 periodEnd;
        uint128 amount;
        uint128 managementFee;
        uint128 toStakers;
    }

    StakedAurelian public immutable staking;
    IERC20 public immutable usdt0;

    address public treasury;
    uint256 public managementBps;
    mapping(address => bool) public payers; // who may send rent (the property company)

    Distribution[] internal distributions;

    event RentDistributed(uint256 indexed index, uint256 amount, uint256 managementFee, uint256 toStakers);
    event PayerSet(address payer, bool allowed);
    event ManagementFeeSet(uint256 managementBps);
    event TreasurySet(address treasury);

    error NotPayer();
    error ZeroAmount();
    error FeeTooHigh();
    error BadPeriod();
    error ZeroAddress();

    constructor(StakedAurelian staking_, address owner_, address treasury_, uint256 managementBps_) Ownable(owner_) {
        staking = staking_;
        usdt0 = staking_.usdt0();
        _setTreasury(treasury_);
        _setManagementFee(managementBps_);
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
    ///         If nobody is staking yet, stAURE holds the stream until the first staker arrives.
    function distributeRent(uint256 amount, uint64 periodStart, uint64 periodEnd) external nonReentrant {
        if (!payers[msg.sender]) revert NotPayer();
        if (amount == 0) revert ZeroAmount();
        if (periodEnd <= periodStart || periodEnd > block.timestamp) revert BadPeriod();
        usdt0.safeTransferFrom(msg.sender, address(this), amount);

        uint256 fee = (amount * managementBps) / 10_000;
        uint256 toStakers = amount - fee;
        if (fee > 0) usdt0.safeTransfer(treasury, fee);
        if (toStakers > 0) {
            usdt0.forceApprove(address(staking), toStakers);
            staking.addReward(toStakers);
        }

        distributions.push(
            Distribution(uint64(block.timestamp), periodStart, periodEnd, uint128(amount), uint128(fee), uint128(toStakers))
        );
        emit RentDistributed(distributions.length - 1, amount, fee, toStakers);
    }

    // ------------------------------------------------------------------ admin

    function setPayer(address p, bool allowed) external onlyOwner {
        payers[p] = allowed;
        emit PayerSet(p, allowed);
    }

    function setManagementFee(uint256 managementBps_) external onlyOwner {
        _setManagementFee(managementBps_);
    }

    function setTreasury(address t) external onlyOwner {
        _setTreasury(t);
    }

    function _setManagementFee(uint256 m) private {
        if (m > MAX_MANAGEMENT_BPS) revert FeeTooHigh();
        managementBps = m;
        emit ManagementFeeSet(m);
    }

    function _setTreasury(address t) private {
        if (t == address(0)) revert ZeroAddress();
        treasury = t;
        emit TreasurySet(t);
    }
}
