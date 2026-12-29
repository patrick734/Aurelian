// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title NavOracle
/// @notice Net asset value of one AURE in US dollars (18 decimals: 1e18 = $1.00), posted by the
///         fund's valuer with the hash and link of the report behind it. A valuer can move NAV by at
///         most `maxChangeBps` per update; a bigger move needs the owner. NAV older than `maxAge`
///         counts as stale, and the fund stops minting and redeeming until a new one is posted.
contract NavOracle is Ownable2Step {
    struct Entry {
        uint128 nav;
        uint64 time;
        bytes32 reportHash;
        string reportURI;
        address by;
    }

    uint256 public constant MAX_CHANGE_CAP = 5000; // a valuer can never be allowed more than 50% per update

    uint256 public maxChangeBps;
    uint256 public maxAge;
    mapping(address => string) public valuers; // address => published name (empty = not a valuer)
    Entry[] internal history;

    event ValuerSet(address valuer, string name);
    event LimitsSet(uint256 maxChangeBps, uint256 maxAge);
    event NavPosted(uint256 indexed index, uint256 nav, bytes32 reportHash, string reportURI, address by);

    error NotValuer();
    error ZeroNav();
    error ChangeTooLarge(uint256 changeBps);
    error BadLimits();
    error NoNav();

    constructor(address owner_, uint256 maxChangeBps_, uint256 maxAge_) Ownable(owner_) {
        _setLimits(maxChangeBps_, maxAge_);
    }

    // ------------------------------------------------------------------ views

    function count() external view returns (uint256) {
        return history.length;
    }

    function entry(uint256 i) external view returns (Entry memory) {
        return history[i];
    }

    function latest() public view returns (uint256 nav, uint256 time, bytes32 reportHash) {
        uint256 n = history.length;
        if (n == 0) return (0, 0, bytes32(0));
        Entry storage e = history[n - 1];
        return (e.nav, e.time, e.reportHash);
    }

    function isFresh() public view returns (bool) {
        (uint256 nav, uint256 time,) = latest();
        return nav != 0 && block.timestamp <= time + maxAge;
    }

    /// @notice The latest NAV, reverting if there is none or it is stale.
    function freshNav() external view returns (uint256 nav) {
        if (!isFresh()) revert NoNav();
        (nav,,) = latest();
    }

    // ------------------------------------------------------------------ posting

    function post(uint256 nav, bytes32 reportHash, string calldata reportURI) external {
        if (bytes(valuers[msg.sender]).length == 0) revert NotValuer();
        (uint256 prev,,) = latest();
        if (prev != 0) {
            uint256 diff = nav > prev ? nav - prev : prev - nav;
            uint256 changeBps = (diff * 10_000) / prev;
            if (changeBps > maxChangeBps) revert ChangeTooLarge(changeBps);
        }
        _post(nav, reportHash, reportURI);
    }

    /// @notice The first NAV, and any move larger than a valuer may make (e.g. after a property sale).
    function postByOwner(uint256 nav, bytes32 reportHash, string calldata reportURI) external onlyOwner {
        _post(nav, reportHash, reportURI);
    }

    // ------------------------------------------------------------------ admin

    function setValuer(address valuer, string calldata name) external onlyOwner {
        valuers[valuer] = name;
        emit ValuerSet(valuer, name);
    }

    function setLimits(uint256 maxChangeBps_, uint256 maxAge_) external onlyOwner {
        _setLimits(maxChangeBps_, maxAge_);
    }

    function _setLimits(uint256 maxChangeBps_, uint256 maxAge_) private {
        if (maxChangeBps_ == 0 || maxChangeBps_ > MAX_CHANGE_CAP || maxAge_ < 1 days || maxAge_ > 400 days) {
            revert BadLimits();
        }
        maxChangeBps = maxChangeBps_;
        maxAge = maxAge_;
        emit LimitsSet(maxChangeBps_, maxAge_);
    }

    function _post(uint256 nav, bytes32 reportHash, string calldata reportURI) private {
        if (nav == 0 || nav > type(uint128).max) revert ZeroNav();
        history.push(Entry(uint128(nav), uint64(block.timestamp), reportHash, reportURI, msg.sender));
        emit NavPosted(history.length - 1, nav, reportHash, reportURI, msg.sender);
    }
}
