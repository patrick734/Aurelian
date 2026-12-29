// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Optional transfer rules (for example an investor allowlist), set by the owner if the issuer needs them.
interface ICompliance {
    function canTransfer(address from, address to, uint256 amount) external view returns (bool);
}

/// @title Aurelian (AURE)
/// @notice One AURE is a share of the Aurelian property portfolio. It is minted and burned only by the
///         fund, at NAV. Rental income arrives in USDT0 and accrues to every holder in proportion to
///         their balance; holders claim it whenever they like. Addresses that can't use income
///         (pools, the redemption queue) can be excluded, so their share goes to everyone else.
contract AurelianToken is ERC20, ERC20Permit, Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 private constant PRECISION = 1e36;

    IERC20 public immutable income; // USDT0
    address public fund; // the only minter and burner, set once
    address public compliance; // zero = no transfer rules
    mapping(address => bool) public distributors;
    mapping(address => bool) public excluded;
    uint256 public excludedSupply;

    uint256 public incomePerToken; // scaled by PRECISION
    mapping(address => uint256) public incomePaid;
    mapping(address => uint256) public incomeOwed;
    uint256 public totalIncome; // all income ever distributed, for the dashboard

    event FundSet(address fund);
    event ComplianceSet(address compliance);
    event DistributorSet(address distributor, bool allowed);
    event ExcludedSet(address account, bool excluded);
    event IncomeDistributed(address indexed from, uint256 amount, uint256 eligibleSupply);
    event IncomeClaimed(address indexed account, uint256 amount);

    error OnlyFund();
    error FundAlreadySet();
    error NotDistributor();
    error NoEligibleSupply();
    error TransferNotAllowed();
    error ZeroAmount();

    constructor(IERC20 income_, address owner_) ERC20("Aurelian", "AURE") ERC20Permit("Aurelian") Ownable(owner_) {
        income = income_;
    }

    // ------------------------------------------------------------------ fund

    function mint(address to, uint256 amount) external {
        if (msg.sender != fund) revert OnlyFund();
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external {
        if (msg.sender != fund) revert OnlyFund();
        _burn(from, amount);
    }

    // ------------------------------------------------------------------ income

    /// @notice Supply that earns income (total supply minus excluded balances).
    function eligibleSupply() public view returns (uint256) {
        return totalSupply() - excludedSupply;
    }

    /// @notice Pulls `amount` USDT0 from the caller and shares it across eligible holders.
    function distributeIncome(uint256 amount) external nonReentrant {
        if (!distributors[msg.sender]) revert NotDistributor();
        if (amount == 0) revert ZeroAmount();
        uint256 supply = eligibleSupply();
        if (supply == 0) revert NoEligibleSupply();
        income.safeTransferFrom(msg.sender, address(this), amount);
        incomePerToken += (amount * PRECISION) / supply;
        totalIncome += amount;
        emit IncomeDistributed(msg.sender, amount, supply);
    }

    function claimableIncome(address account) public view returns (uint256) {
        if (excluded[account]) return incomeOwed[account];
        return incomeOwed[account] + (balanceOf(account) * (incomePerToken - incomePaid[account])) / PRECISION;
    }

    /// @notice Pays `account` its income. Anyone may call it; the USDT0 always goes to `account`.
    function claimIncome(address account) external nonReentrant returns (uint256 amount) {
        _settle(account);
        amount = incomeOwed[account];
        if (amount == 0) return 0;
        incomeOwed[account] = 0;
        income.safeTransfer(account, amount);
        emit IncomeClaimed(account, amount);
    }

    // ------------------------------------------------------------------ admin

    function setFund(address fund_) external onlyOwner {
        if (fund != address(0)) revert FundAlreadySet();
        fund = fund_;
        emit FundSet(fund_);
    }

    function setCompliance(address compliance_) external onlyOwner {
        compliance = compliance_;
        emit ComplianceSet(compliance_);
    }

    function setDistributor(address d, bool allowed) external onlyOwner {
        distributors[d] = allowed;
        emit DistributorSet(d, allowed);
    }

    /// @notice Excluded addresses stop earning income from now on; what they earned so far stays claimable.
    function setExcluded(address account, bool isExcluded) external onlyOwner {
        if (excluded[account] == isExcluded) return;
        _settle(account);
        uint256 bal = balanceOf(account);
        if (isExcluded) excludedSupply += bal;
        else excludedSupply -= bal;
        excluded[account] = isExcluded;
        incomePaid[account] = incomePerToken;
        emit ExcludedSet(account, isExcluded);
    }

    // ------------------------------------------------------------------ internals

    function _settle(address account) private {
        if (account == address(0)) return;
        if (!excluded[account]) {
            incomeOwed[account] += (balanceOf(account) * (incomePerToken - incomePaid[account])) / PRECISION;
        }
        incomePaid[account] = incomePerToken;
    }

    function _update(address from, address to, uint256 value) internal override {
        address c = compliance;
        if (c != address(0) && from != address(0) && to != address(0)) {
            if (!ICompliance(c).canTransfer(from, to, value)) revert TransferNotAllowed();
        }
        _settle(from);
        _settle(to);
        super._update(from, to, value);
        if (from != address(0) && excluded[from]) excludedSupply -= value;
        if (to != address(0) && excluded[to]) excludedSupply += value;
    }
}
