// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IERC20} from "base/interfaces/IERC20.sol";
import {ChallengeEscrow} from "./ChallengeEscrow.sol";

interface IChallengeEnrollment {
    function enroll(bytes32 id, ChallengeEscrow escrow, address creator) external;
}

contract ChallengeFactory {
    IERC20 public immutable token;
    address public immutable coordinator;
    mapping(address => uint256) public creatorNonce;
    mapping(bytes32 => address) public escrows;
    event ProjectCreated(bytes32 indexed projectId, address indexed escrow, address indexed creator, bytes32 metadataHash, string metadataURI);
    error Invalid();
    constructor(IERC20 token_, address coordinator_) { token = token_; coordinator = coordinator_; }
    function create(bytes32 metadataHash, string calldata metadataURI, uint64 fundingDeadline,
        uint64 reviewPeriod, uint64 retryPeriod, ChallengeEscrow.Input[] calldata milestones)
        external returns (bytes32 id, ChallengeEscrow escrow) {
        if (metadataHash == 0 || bytes(metadataURI).length == 0 || bytes(metadataURI).length > 2048) revert Invalid();
        id = keccak256(abi.encode(block.chainid,address(this),msg.sender,creatorNonce[msg.sender]++));
        escrow = new ChallengeEscrow(token,coordinator,msg.sender,id,fundingDeadline,reviewPeriod,retryPeriod,milestones);
        escrows[id] = address(escrow);
        IChallengeEnrollment(coordinator).enroll(id,escrow,msg.sender);
        emit ProjectCreated(id,address(escrow),msg.sender,metadataHash,metadataURI);
    }
}
