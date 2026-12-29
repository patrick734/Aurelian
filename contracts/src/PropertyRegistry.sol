// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title PropertyRegistry
/// @notice Aurelian's proof of ownership and performance. Each property the fund owns is listed with
///         a link to its documents (title deed, company records, photos) and their hash, so anyone can
///         check a file hasn't been swapped. Named attesters (a valuer, an auditor, the property manager)
///         publish each period's valuation, occupancy, rent and costs, again with the report's hash and
///         link. Nothing here is computed on-chain: it is a public, permanent record of who said what, when.
contract PropertyRegistry is Ownable2Step {
    enum Kind {
        Residential,
        Commercial,
        Industrial,
        MixedUse
    }

    struct Property {
        string name;
        string location; // city, country
        Kind kind;
        string docsURI; // e.g. ipfs://... JSON with deed, company records, photos
        bytes32 docsHash;
        string imageURI; // photo of the building itself, e.g. ipfs://...
        uint64 listedAt;
        uint64 soldAt; // 0 while the fund owns it
    }

    /// @dev Money in US dollars with 6 decimals, like USDT0.
    struct Report {
        uint64 periodStart;
        uint64 periodEnd;
        uint64 time;
        uint16 occupancyBps;
        uint128 valuation;
        uint128 grossRent;
        uint128 expenses;
        address attester;
        bytes32 reportHash;
        string reportURI;
    }

    Property[] internal properties;
    mapping(uint256 => Report[]) internal reports;
    mapping(address => string) public attesters; // address => published name (empty = not an attester)

    event AttesterSet(address attester, string name);
    event PropertyImageSet(uint256 indexed id, string imageURI);
    event PropertyListed(uint256 indexed id, string name, string location, Kind kind, string docsURI, bytes32 docsHash);
    event PropertyDocsUpdated(uint256 indexed id, string docsURI, bytes32 docsHash);
    event PropertySold(uint256 indexed id, uint64 soldAt);
    event Reported(uint256 indexed id, uint256 indexed index, address indexed attester, string reportURI);

    error NotAttester();
    error UnknownProperty();
    error BadReport();

    constructor(address owner_) Ownable(owner_) {}

    // ------------------------------------------------------------------ views

    function propertyCount() external view returns (uint256) {
        return properties.length;
    }

    function property(uint256 id) external view returns (Property memory) {
        if (id >= properties.length) revert UnknownProperty();
        return properties[id];
    }

    function reportCount(uint256 id) external view returns (uint256) {
        return reports[id].length;
    }

    function report(uint256 id, uint256 i) external view returns (Report memory) {
        return reports[id][i];
    }

    function latestReport(uint256 id) external view returns (Report memory r) {
        uint256 n = reports[id].length;
        if (n > 0) r = reports[id][n - 1];
    }

    // ------------------------------------------------------------------ owner

    function setAttester(address a, string calldata name) external onlyOwner {
        attesters[a] = name;
        emit AttesterSet(a, name);
    }

    function list(
        string calldata name,
        string calldata location,
        Kind kind,
        string calldata docsURI,
        bytes32 docsHash,
        string calldata imageURI
    ) external onlyOwner returns (uint256 id) {
        id = properties.length;
        properties.push(Property(name, location, kind, docsURI, docsHash, imageURI, uint64(block.timestamp), 0));
        emit PropertyListed(id, name, location, kind, docsURI, docsHash);
        if (bytes(imageURI).length != 0) emit PropertyImageSet(id, imageURI);
    }

    function setImage(uint256 id, string calldata imageURI) external onlyOwner {
        if (id >= properties.length) revert UnknownProperty();
        properties[id].imageURI = imageURI;
        emit PropertyImageSet(id, imageURI);
    }

    function updateDocs(uint256 id, string calldata docsURI, bytes32 docsHash) external onlyOwner {
        if (id >= properties.length) revert UnknownProperty();
        properties[id].docsURI = docsURI;
        properties[id].docsHash = docsHash;
        emit PropertyDocsUpdated(id, docsURI, docsHash);
    }

    function markSold(uint256 id) external onlyOwner {
        if (id >= properties.length) revert UnknownProperty();
        properties[id].soldAt = uint64(block.timestamp);
        emit PropertySold(id, uint64(block.timestamp));
    }

    // ------------------------------------------------------------------ attesters

    function submitReport(
        uint256 id,
        uint64 periodStart,
        uint64 periodEnd,
        uint16 occupancyBps,
        uint128 valuation,
        uint128 grossRent,
        uint128 expenses,
        bytes32 reportHash,
        string calldata reportURI
    ) external {
        if (bytes(attesters[msg.sender]).length == 0) revert NotAttester();
        if (id >= properties.length) revert UnknownProperty();
        if (periodEnd <= periodStart || periodEnd > block.timestamp || occupancyBps > 10_000) revert BadReport();
        reports[id].push(
            Report(
                periodStart,
                periodEnd,
                uint64(block.timestamp),
                occupancyBps,
                valuation,
                grossRent,
                expenses,
                msg.sender,
                reportHash,
                reportURI
            )
        );
        emit Reported(id, reports[id].length - 1, msg.sender, reportURI);
    }
}
