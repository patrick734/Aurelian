// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title AureDrop
/// @notice Pays AURE rewards (points seasons, liquidity mining) from a list published as a Merkle root.
///         The list is cumulative: each entry is everything an address has earned so far, so a new season
///         simply publishes a bigger list and people claim the difference. A new root goes live 48 hours
///         after it is proposed, so anyone can check the published list against it first.
///         The AURE paid out is bought or set aside by the treasury; this contract never mints.
contract AureDrop is Ownable2Step {
    using SafeERC20 for IERC20;

    uint256 public constant DELAY = 48 hours;

    IERC20 public immutable aure;
    bytes32 public root;
    bytes32 public pendingRoot;
    uint64 public pendingAt;
    string public listURI; // where the full list is published
    string public pendingListURI;
    mapping(address => uint256) public claimed;

    event RootProposed(bytes32 root, string listURI, uint256 liveAt);
    event RootActivated(bytes32 root, string listURI);
    event Claimed(address indexed account, uint256 amount, uint256 total);

    error NoPendingRoot();
    error TooEarly();
    error BadProof();
    error NothingToClaim();

    constructor(IERC20 aure_, address owner_) Ownable(owner_) {
        aure = aure_;
    }

    function proposeRoot(bytes32 r, string calldata uri) external onlyOwner {
        pendingRoot = r;
        pendingListURI = uri;
        pendingAt = uint64(block.timestamp);
        emit RootProposed(r, uri, block.timestamp + DELAY);
    }

    /// @notice Anyone can make a proposed root live once the delay has passed.
    function activateRoot() external {
        if (pendingRoot == bytes32(0)) revert NoPendingRoot();
        if (block.timestamp < pendingAt + DELAY) revert TooEarly();
        root = pendingRoot;
        listURI = pendingListURI;
        pendingRoot = bytes32(0);
        emit RootActivated(root, listURI);
    }

    /// @dev Leaf: keccak256(bytes.concat(keccak256(abi.encode(account, total)))) (OpenZeppelin StandardMerkleTree).
    function claim(address account, uint256 total, bytes32[] calldata proof) external returns (uint256 amount) {
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(account, total))));
        if (!MerkleProof.verifyCalldata(proof, root, leaf)) revert BadProof();
        amount = total - claimed[account];
        if (amount == 0) revert NothingToClaim();
        claimed[account] = total;
        aure.safeTransfer(account, amount);
        emit Claimed(account, amount, total);
    }
}
