// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ICompliance} from "./AurelianToken.sol";

/// @title AllowList
/// @notice Optional transfer rules for AURE. Deployed unused; the owner switches it on with
///         AurelianToken.setCompliance(allowList) only if the issuer's lawyers require it. Once on, AURE
///         can only be minted to, and moved between, approved addresses. Protocol contracts are approved
///         at deploy. Managers (e.g. a KYC provider's wallet) approve investors.
contract AllowList is ICompliance, Ownable2Step {
    mapping(address => bool) public allowed;
    mapping(address => bool) public managers;

    event Allowed(address indexed account, bool allowed);
    event ManagerSet(address manager, bool allowed);

    error NotManager();

    constructor(address owner_) Ownable(owner_) {}

    function canTransfer(address from, address to, uint256) external view returns (bool) {
        return allowed[from] && allowed[to];
    }

    function setAllowed(address[] calldata accounts, bool ok) external {
        if (!managers[msg.sender] && msg.sender != owner()) revert NotManager();
        for (uint256 i; i < accounts.length; ++i) {
            allowed[accounts[i]] = ok;
            emit Allowed(accounts[i], ok);
        }
    }

    function setManager(address m, bool ok) external onlyOwner {
        managers[m] = ok;
        emit ManagerSet(m, ok);
    }
}
