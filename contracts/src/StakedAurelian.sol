// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {Nonces} from "@openzeppelin/contracts/utils/Nonces.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Staked Aurelian (stAURE)
/// @notice Stake AURE to earn Aurelian's rental income and to vote on how Aurelian is run.
///         AURE is a plain token launched on hookit.fun; this contract works with any ERC20 and relies on
///         no hooks, votes or permit in it. Rent arrives in USDT0 from the IncomeRouter (anyone may also
///         top up with addReward) and is streamed to stakers over 30 days, so a payment made just before
///         someone stakes isn't captured by them. stAURE can't be transferred. Unstaking takes a 7-day
///         cooldown, during which the amount earns nothing and has no votes.
contract StakedAurelian is ERC20, ERC20Permit, ERC20Votes, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant STREAM = 30 days;
    uint256 public constant COOLDOWN = 7 days;
    uint256 private constant ACC = 1e30;

    IERC20 public immutable aure;
    IERC20 public immutable usdt0;

    uint256 public rate; // USDT0 per second, scaled by ACC
    uint256 public streamEnd;
    uint256 public lastUpdate;
    uint256 public accPerShare; // scaled by ACC
    uint256 public totalStreamed; // USDT0 ever added, for the dashboard
    mapping(address => uint256) public paidPerShare;
    mapping(address => uint256) public pending;

    struct Unstake {
        uint128 amount;
        uint64 readyAt;
    }

    mapping(address => Unstake) public unstakes;
    uint256 public cooling; // AURE in cooldown

    event Staked(address indexed account, uint256 amount);
    event CooldownStarted(address indexed account, uint256 amount, uint256 readyAt);
    event Withdrawn(address indexed account, uint256 amount);
    event RewardAdded(address indexed from, uint256 amount, uint256 streamEnd);
    event RewardPaid(address indexed account, uint256 amount);

    error ZeroAmount();
    error NotReady();
    error NonTransferable();

    error ZeroAddress();

    constructor(IERC20 aure_, IERC20 usdt0_) ERC20("Staked Aurelian", "stAURE") ERC20Permit("Staked Aurelian") {
        if (address(aure_) == address(0) || address(usdt0_) == address(0) || aure_ == usdt0_) revert ZeroAddress();
        aure = aure_;
        usdt0 = usdt0_;
    }

    // ------------------------------------------------------------------ views

    function streaming() public view returns (uint256) {
        return block.timestamp < streamEnd ? ((streamEnd - block.timestamp) * rate) / ACC : 0;
    }

    function currentAcc() public view returns (uint256) {
        uint256 supply = totalSupply();
        uint256 end = block.timestamp < streamEnd ? block.timestamp : streamEnd;
        if (supply == 0 || end <= lastUpdate) return accPerShare;
        return accPerShare + ((end - lastUpdate) * rate) / supply;
    }

    function earned(address account) public view returns (uint256) {
        return pending[account] + (balanceOf(account) * (currentAcc() - paidPerShare[account])) / ACC;
    }

    // ------------------------------------------------------------------ staking

    function stake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _checkpoint(msg.sender);
        // count what arrived, so a token that takes a fee on transfer can't leave stAURE short
        uint256 before = aure.balanceOf(address(this));
        aure.safeTransferFrom(msg.sender, address(this), amount);
        amount = aure.balanceOf(address(this)) - before;
        if (amount == 0) revert ZeroAmount();
        if (delegates(msg.sender) == address(0)) _delegate(msg.sender, msg.sender);
        _mint(msg.sender, amount);
        emit Staked(msg.sender, amount);
    }

    /// @notice Moves `amount` into the 7-day cooldown (added to anything already cooling; the clock restarts).
    function startCooldown(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _checkpoint(msg.sender);
        _burn(msg.sender, amount);
        Unstake storage u = unstakes[msg.sender];
        u.amount += uint128(amount);
        u.readyAt = uint64(block.timestamp + COOLDOWN);
        cooling += amount;
        emit CooldownStarted(msg.sender, u.amount, u.readyAt);
    }

    function withdraw() external nonReentrant {
        Unstake memory u = unstakes[msg.sender];
        if (u.amount == 0) revert ZeroAmount();
        if (block.timestamp < u.readyAt) revert NotReady();
        delete unstakes[msg.sender];
        cooling -= u.amount;
        aure.safeTransfer(msg.sender, u.amount);
        emit Withdrawn(msg.sender, u.amount);
    }

    function claim() external nonReentrant returns (uint256 amount) {
        _checkpoint(msg.sender);
        amount = pending[msg.sender];
        if (amount == 0) return 0;
        pending[msg.sender] = 0;
        usdt0.safeTransfer(msg.sender, amount);
        emit RewardPaid(msg.sender, amount);
    }

    // ------------------------------------------------------------------ rewards

    /// @notice Adds `amount` USDT0 from the caller to the stream (rent from the IncomeRouter, or anyone's top-up).
    function addReward(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        usdt0.safeTransferFrom(msg.sender, address(this), amount);
        _addToStream(msg.sender, amount);
    }

    // ------------------------------------------------------------------ internals

    function _addToStream(address from, uint256 amount) private {
        _checkpoint(address(0));
        uint256 total = amount * ACC + (block.timestamp < streamEnd ? (streamEnd - block.timestamp) * rate : 0);
        rate = total / STREAM;
        lastUpdate = block.timestamp;
        streamEnd = block.timestamp + STREAM;
        totalStreamed += amount;
        emit RewardAdded(from, amount, streamEnd);
    }

    function _checkpoint(address account) private {
        if (totalSupply() == 0) {
            // nobody to pay: pause the stream so what's left is kept for the next stakers
            if (streamEnd > lastUpdate) streamEnd = block.timestamp + (streamEnd - lastUpdate);
            lastUpdate = block.timestamp;
            if (account != address(0)) paidPerShare[account] = accPerShare; // balance is 0, nothing to add
            return;
        }
        accPerShare = currentAcc();
        lastUpdate = block.timestamp < streamEnd ? block.timestamp : (streamEnd > lastUpdate ? streamEnd : lastUpdate);
        if (account != address(0)) {
            pending[account] += (balanceOf(account) * (accPerShare - paidPerShare[account])) / ACC;
            paidPerShare[account] = accPerShare;
        }
    }

    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Votes) {
        if (from != address(0) && to != address(0)) revert NonTransferable();
        super._update(from, to, value);
    }

    function approve(address, uint256) public pure override returns (bool) {
        revert NonTransferable();
    }

    function clock() public view override returns (uint48) {
        return uint48(block.timestamp);
    }

    // solhint-disable-next-line func-name-mixedcase
    function CLOCK_MODE() public pure override returns (string memory) {
        return "mode=timestamp";
    }

    function nonces(address owner) public view override(ERC20Permit, Nonces) returns (uint256) {
        return super.nonces(owner);
    }
}
