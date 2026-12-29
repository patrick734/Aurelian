// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Stand-in for the $AURE token launched on hookit.fun: a plain ERC20 with no votes, permit or
///         hooks, so the tests prove Aurelian doesn't rely on any of those.
contract MockAURE is ERC20 {
    constructor(address to, uint256 supply) ERC20("Aurelian", "AURE") {
        _mint(to, supply);
    }
}

/// @notice A token that burns 1% of every transfer, to check stAURE only credits what arrives.
contract FeeOnTransferToken is ERC20 {
    constructor(address to, uint256 supply) ERC20("Fee Token", "FEE") {
        _mint(to, supply);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = value / 100;
            super._update(from, address(0), fee);
            value -= fee;
        }
        super._update(from, to, value);
    }
}
