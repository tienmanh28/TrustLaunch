// Generated from actual Foundry artifacts; do not edit.
export const governanceContracts = {
  "ProtocolGovernor": {
    "abi": [
      {
        "type": "constructor",
        "inputs": [
          {
            "name": "protocolVotingAsset",
            "type": "address",
            "internalType": "contract IVotes"
          },
          {
            "name": "initialVotingDelay",
            "type": "uint48",
            "internalType": "uint48"
          },
          {
            "name": "initialVotingPeriod",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "initialProposalThreshold",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "initialQuorumNumerator",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "receive",
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "BALLOT_TYPEHASH",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "CLOCK_MODE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "COUNTING_MODE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "EXTENDED_BALLOT_TYPEHASH",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "cancel",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVote",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteBySig",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "signature",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReason",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReasonAndParams",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReasonAndParamsBySig",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          },
          {
            "name": "signature",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "clock",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint48",
            "internalType": "uint48"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "eip712Domain",
        "inputs": [],
        "outputs": [
          {
            "name": "fields",
            "type": "bytes1",
            "internalType": "bytes1"
          },
          {
            "name": "name",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "version",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "chainId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "verifyingContract",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "extensions",
            "type": "uint256[]",
            "internalType": "uint256[]"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "execute",
        "inputs": [
          {
            "name": "",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "getProposalId",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getVotes",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getVotesWithParams",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "hasVoted",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "hashProposal",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "name",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "nonces",
        "inputs": [
          {
            "name": "owner",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "onERC1155BatchReceived",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "onERC1155Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "onERC721Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "proposalDeadline",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalEta",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalNeedsQueuing",
        "inputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalProposer",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalSnapshot",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalThreshold",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalVotes",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "againstVotes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "forVotes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "abstainVotes",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "propose",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "description",
            "type": "string",
            "internalType": "string"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "queue",
        "inputs": [
          {
            "name": "",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "quorum",
        "inputs": [
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumDenominator",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumNumerator",
        "inputs": [
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumNumerator",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "relay",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "setProposalThreshold",
        "inputs": [
          {
            "name": "newProposalThreshold",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "setVotingDelay",
        "inputs": [
          {
            "name": "newVotingDelay",
            "type": "uint48",
            "internalType": "uint48"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "setVotingPeriod",
        "inputs": [
          {
            "name": "newVotingPeriod",
            "type": "uint32",
            "internalType": "uint32"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "state",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint8",
            "internalType": "enum IGovernor.ProposalState"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "supportsInterface",
        "inputs": [
          {
            "name": "interfaceId",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "token",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "contract IERC5805"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "updateQuorumNumerator",
        "inputs": [
          {
            "name": "newQuorumNumerator",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "version",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "votingDelay",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "votingPeriod",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "event",
        "name": "EIP712DomainChanged",
        "inputs": [],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalCanceled",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalCreated",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "proposer",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          },
          {
            "name": "targets",
            "type": "address[]",
            "indexed": false,
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "indexed": false,
            "internalType": "uint256[]"
          },
          {
            "name": "signatures",
            "type": "string[]",
            "indexed": false,
            "internalType": "string[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "indexed": false,
            "internalType": "bytes[]"
          },
          {
            "name": "voteStart",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "voteEnd",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "description",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalExecuted",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalQueued",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "etaSeconds",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalThresholdSet",
        "inputs": [
          {
            "name": "oldProposalThreshold",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newProposalThreshold",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "QuorumNumeratorUpdated",
        "inputs": [
          {
            "name": "oldQuorumNumerator",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newQuorumNumerator",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VoteCast",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "indexed": false,
            "internalType": "uint8"
          },
          {
            "name": "weight",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "reason",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VoteCastWithParams",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "indexed": false,
            "internalType": "uint8"
          },
          {
            "name": "weight",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "reason",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "indexed": false,
            "internalType": "bytes"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VotingDelaySet",
        "inputs": [
          {
            "name": "oldVotingDelay",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newVotingDelay",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VotingPeriodSet",
        "inputs": [
          {
            "name": "oldVotingPeriod",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newVotingPeriod",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "error",
        "name": "CheckpointUnorderedInsertion",
        "inputs": []
      },
      {
        "type": "error",
        "name": "ERC6372InconsistentClock",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernanceDepositsDisabled",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernanceExecutionDisabled",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorAlreadyCastVote",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorAlreadyQueuedProposal",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorDisabledDeposit",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInsufficientProposerVotes",
        "inputs": [
          {
            "name": "proposer",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "votes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "threshold",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidProposalLength",
        "inputs": [
          {
            "name": "targets",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "calldatas",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "values",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidQuorumFraction",
        "inputs": [
          {
            "name": "quorumNumerator",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "quorumDenominator",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidSignature",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidVoteParams",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInvalidVoteType",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInvalidVotingPeriod",
        "inputs": [
          {
            "name": "votingPeriod",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorNonexistentProposal",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorOnlyExecutor",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorProposalQueueingFailed",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorProposalQueueingNotRequired",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorRestrictedProposer",
        "inputs": [
          {
            "name": "proposer",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorUnableToCancel",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorUnexpectedProposalState",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "current",
            "type": "uint8",
            "internalType": "enum IGovernor.ProposalState"
          },
          {
            "name": "expectedStates",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      },
      {
        "type": "error",
        "name": "InvalidAccountNonce",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "currentNonce",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "InvalidQuorum",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidShortString",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidVotingAsset",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidVotingDelay",
        "inputs": []
      },
      {
        "type": "error",
        "name": "SafeCastOverflowedUintDowncast",
        "inputs": [
          {
            "name": "bits",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "StringTooLong",
        "inputs": [
          {
            "name": "str",
            "type": "string",
            "internalType": "string"
          }
        ]
      },
      {
        "type": "error",
        "name": "UnsupportedVotingClock",
        "inputs": []
      }
    ],
    "profile": {
      "bytes": 14242,
      "groups": [
        [
          {
            "start": 2362,
            "length": 32
          },
          {
            "start": 3188,
            "length": 32
          },
          {
            "start": 4116,
            "length": 32
          },
          {
            "start": 6577,
            "length": 32
          },
          {
            "start": 7046,
            "length": 32
          }
        ],
        [
          {
            "start": 6348,
            "length": 32
          }
        ],
        [
          {
            "start": 6391,
            "length": 32
          }
        ],
        [
          {
            "start": 8967,
            "length": 32
          }
        ],
        [
          {
            "start": 9009,
            "length": 32
          }
        ],
        [
          {
            "start": 9051,
            "length": 32
          }
        ],
        [
          {
            "start": 9132,
            "length": 32
          }
        ],
        [
          {
            "start": 9172,
            "length": 32
          }
        ]
      ],
      "hash": "0xbd7b1a9c188be4a2071a5bef9e9c29f37e835e3075bcc8e7073e7086f8badcfc"
    }
  },
  "TimelockedProtocolGovernor": {
    "abi": [
      {
        "type": "constructor",
        "inputs": [
          {
            "name": "asset",
            "type": "address",
            "internalType": "contract IVotes"
          },
          {
            "name": "controller",
            "type": "address",
            "internalType": "contract TimelockController"
          },
          {
            "name": "config",
            "type": "address",
            "internalType": "contract SandboxGovernanceConfig"
          },
          {
            "name": "delayBlocks",
            "type": "uint48",
            "internalType": "uint48"
          },
          {
            "name": "periodBlocks",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "threshold",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "quorumPercent",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "receive",
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "BALLOT_TYPEHASH",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "CLOCK_MODE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "COUNTING_MODE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "EXTENDED_BALLOT_TYPEHASH",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "cancel",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVote",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteBySig",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "signature",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReason",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReasonAndParams",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "castVoteWithReasonAndParamsBySig",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "reason",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          },
          {
            "name": "signature",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "clock",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint48",
            "internalType": "uint48"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "eip712Domain",
        "inputs": [],
        "outputs": [
          {
            "name": "fields",
            "type": "bytes1",
            "internalType": "bytes1"
          },
          {
            "name": "name",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "version",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "chainId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "verifyingContract",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "extensions",
            "type": "uint256[]",
            "internalType": "uint256[]"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "execute",
        "inputs": [
          {
            "name": "t",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "v",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "d",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "hash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "getProposalId",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getVotes",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getVotesWithParams",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "params",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "hasVoted",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "hashProposal",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "descriptionHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "name",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "nonces",
        "inputs": [
          {
            "name": "owner",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "onERC1155BatchReceived",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "onERC1155Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "onERC721Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "proposalDeadline",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalEta",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalNeedsQueuing",
        "inputs": [
          {
            "name": "id",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalProposer",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalSnapshot",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalThreshold",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "proposalVotes",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "againstVotes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "forVotes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "abstainVotes",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "propose",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "description",
            "type": "string",
            "internalType": "string"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "queue",
        "inputs": [
          {
            "name": "t",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "v",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "d",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "hash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "quorum",
        "inputs": [
          {
            "name": "point",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumDenominator",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumNumerator",
        "inputs": [
          {
            "name": "timepoint",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "quorumNumerator",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "relay",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "sandbox",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "contract SandboxGovernanceConfig"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "setProposalThreshold",
        "inputs": [
          {
            "name": "newProposalThreshold",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "setVotingDelay",
        "inputs": [
          {
            "name": "newVotingDelay",
            "type": "uint48",
            "internalType": "uint48"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "setVotingPeriod",
        "inputs": [
          {
            "name": "newVotingPeriod",
            "type": "uint32",
            "internalType": "uint32"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "state",
        "inputs": [
          {
            "name": "id",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint8",
            "internalType": "enum IGovernor.ProposalState"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "supportsInterface",
        "inputs": [
          {
            "name": "interfaceId",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "timelock",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "token",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "contract IERC5805"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "updateQuorumNumerator",
        "inputs": [
          {
            "name": "newQuorumNumerator",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "updateTimelock",
        "inputs": [
          {
            "name": "newTimelock",
            "type": "address",
            "internalType": "contract TimelockController"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "version",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "string",
            "internalType": "string"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "votingDelay",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "votingPeriod",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "event",
        "name": "EIP712DomainChanged",
        "inputs": [],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalCanceled",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalCreated",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "proposer",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          },
          {
            "name": "targets",
            "type": "address[]",
            "indexed": false,
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "indexed": false,
            "internalType": "uint256[]"
          },
          {
            "name": "signatures",
            "type": "string[]",
            "indexed": false,
            "internalType": "string[]"
          },
          {
            "name": "calldatas",
            "type": "bytes[]",
            "indexed": false,
            "internalType": "bytes[]"
          },
          {
            "name": "voteStart",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "voteEnd",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "description",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalExecuted",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalQueued",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "etaSeconds",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "ProposalThresholdSet",
        "inputs": [
          {
            "name": "oldProposalThreshold",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newProposalThreshold",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "QuorumNumeratorUpdated",
        "inputs": [
          {
            "name": "oldQuorumNumerator",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newQuorumNumerator",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "TimelockChange",
        "inputs": [
          {
            "name": "oldTimelock",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          },
          {
            "name": "newTimelock",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VoteCast",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "indexed": false,
            "internalType": "uint8"
          },
          {
            "name": "weight",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "reason",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VoteCastWithParams",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "proposalId",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "support",
            "type": "uint8",
            "indexed": false,
            "internalType": "uint8"
          },
          {
            "name": "weight",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "reason",
            "type": "string",
            "indexed": false,
            "internalType": "string"
          },
          {
            "name": "params",
            "type": "bytes",
            "indexed": false,
            "internalType": "bytes"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VotingDelaySet",
        "inputs": [
          {
            "name": "oldVotingDelay",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newVotingDelay",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "VotingPeriodSet",
        "inputs": [
          {
            "name": "oldVotingPeriod",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newVotingPeriod",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "error",
        "name": "AdministrationDisabled",
        "inputs": []
      },
      {
        "type": "error",
        "name": "CheckpointUnorderedInsertion",
        "inputs": []
      },
      {
        "type": "error",
        "name": "ERC6372InconsistentClock",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorAlreadyCastVote",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorAlreadyQueuedProposal",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorDisabledDeposit",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInsufficientProposerVotes",
        "inputs": [
          {
            "name": "proposer",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "votes",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "threshold",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidProposalLength",
        "inputs": [
          {
            "name": "targets",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "calldatas",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "values",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidQuorumFraction",
        "inputs": [
          {
            "name": "quorumNumerator",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "quorumDenominator",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidSignature",
        "inputs": [
          {
            "name": "voter",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorInvalidVoteParams",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInvalidVoteType",
        "inputs": []
      },
      {
        "type": "error",
        "name": "GovernorInvalidVotingPeriod",
        "inputs": [
          {
            "name": "votingPeriod",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorNonexistentProposal",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorOnlyExecutor",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorProposalQueueingFailed",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorProposalQueueingNotRequired",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorRestrictedProposer",
        "inputs": [
          {
            "name": "proposer",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorUnableToCancel",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "GovernorUnexpectedProposalState",
        "inputs": [
          {
            "name": "proposalId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "current",
            "type": "uint8",
            "internalType": "enum IGovernor.ProposalState"
          },
          {
            "name": "expectedStates",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      },
      {
        "type": "error",
        "name": "InvalidAccountNonce",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "currentNonce",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "InvalidBinding",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidLocalSettings",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidSandboxOperation",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidShortString",
        "inputs": []
      },
      {
        "type": "error",
        "name": "InvalidVotingSource",
        "inputs": []
      },
      {
        "type": "error",
        "name": "SafeCastOverflowedUintDowncast",
        "inputs": [
          {
            "name": "bits",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "StringTooLong",
        "inputs": [
          {
            "name": "str",
            "type": "string",
            "internalType": "string"
          }
        ]
      }
    ],
    "profile": {
      "bytes": 17725,
      "groups": [
        [
          {
            "start": 1104,
            "length": 32
          },
          {
            "start": 4970,
            "length": 32
          },
          {
            "start": 5172,
            "length": 32
          },
          {
            "start": 5308,
            "length": 32
          }
        ],
        [
          {
            "start": 2574,
            "length": 32
          },
          {
            "start": 3226,
            "length": 32
          },
          {
            "start": 4145,
            "length": 32
          },
          {
            "start": 7552,
            "length": 32
          },
          {
            "start": 8126,
            "length": 32
          }
        ],
        [
          {
            "start": 7323,
            "length": 32
          }
        ],
        [
          {
            "start": 7366,
            "length": 32
          }
        ],
        [
          {
            "start": 12131,
            "length": 32
          }
        ],
        [
          {
            "start": 12173,
            "length": 32
          }
        ],
        [
          {
            "start": 12215,
            "length": 32
          }
        ],
        [
          {
            "start": 12296,
            "length": 32
          }
        ],
        [
          {
            "start": 12336,
            "length": 32
          }
        ]
      ],
      "hash": "0x32ecd12044ce1f4066fd54baa7914a3b763d7ffc982dd73a845f1c5e1f1cc23c"
    }
  },
  "TimelockController": {
    "abi": [
      {
        "type": "constructor",
        "inputs": [
          {
            "name": "minDelay",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "proposers",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "executors",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "admin",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "receive",
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "CANCELLER_ROLE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "DEFAULT_ADMIN_ROLE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "EXECUTOR_ROLE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "PROPOSER_ROLE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "cancel",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "execute",
        "inputs": [
          {
            "name": "target",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "payload",
            "type": "bytes",
            "internalType": "bytes"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "executeBatch",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "payloads",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [],
        "stateMutability": "payable"
      },
      {
        "type": "function",
        "name": "getMinDelay",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getOperationState",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint8",
            "internalType": "enum TimelockController.OperationState"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getRoleAdmin",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "getTimestamp",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "grantRole",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "hasRole",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "hashOperation",
        "inputs": [
          {
            "name": "target",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "data",
            "type": "bytes",
            "internalType": "bytes"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "hashOperationBatch",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "payloads",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "stateMutability": "pure"
      },
      {
        "type": "function",
        "name": "isOperation",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "isOperationDone",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "isOperationPending",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "isOperationReady",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "onERC1155BatchReceived",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "onERC1155Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "onERC721Received",
        "inputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "",
            "type": "bytes",
            "internalType": "bytes"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "renounceRole",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "callerConfirmation",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "revokeRole",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "schedule",
        "inputs": [
          {
            "name": "target",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "data",
            "type": "bytes",
            "internalType": "bytes"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "delay",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "scheduleBatch",
        "inputs": [
          {
            "name": "targets",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "values",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "payloads",
            "type": "bytes[]",
            "internalType": "bytes[]"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "delay",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "supportsInterface",
        "inputs": [
          {
            "name": "interfaceId",
            "type": "bytes4",
            "internalType": "bytes4"
          }
        ],
        "outputs": [
          {
            "name": "",
            "type": "bool",
            "internalType": "bool"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "updateDelay",
        "inputs": [
          {
            "name": "newDelay",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "event",
        "name": "CallExecuted",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "index",
            "type": "uint256",
            "indexed": true,
            "internalType": "uint256"
          },
          {
            "name": "target",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          },
          {
            "name": "value",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "data",
            "type": "bytes",
            "indexed": false,
            "internalType": "bytes"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "CallSalt",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "salt",
            "type": "bytes32",
            "indexed": false,
            "internalType": "bytes32"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "CallScheduled",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "index",
            "type": "uint256",
            "indexed": true,
            "internalType": "uint256"
          },
          {
            "name": "target",
            "type": "address",
            "indexed": false,
            "internalType": "address"
          },
          {
            "name": "value",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "data",
            "type": "bytes",
            "indexed": false,
            "internalType": "bytes"
          },
          {
            "name": "predecessor",
            "type": "bytes32",
            "indexed": false,
            "internalType": "bytes32"
          },
          {
            "name": "delay",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "Cancelled",
        "inputs": [
          {
            "name": "id",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "MinDelayChange",
        "inputs": [
          {
            "name": "oldDuration",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newDuration",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "RoleAdminChanged",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "previousAdminRole",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "newAdminRole",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "RoleGranted",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "account",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "sender",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          }
        ],
        "anonymous": false
      },
      {
        "type": "event",
        "name": "RoleRevoked",
        "inputs": [
          {
            "name": "role",
            "type": "bytes32",
            "indexed": true,
            "internalType": "bytes32"
          },
          {
            "name": "account",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          },
          {
            "name": "sender",
            "type": "address",
            "indexed": true,
            "internalType": "address"
          }
        ],
        "anonymous": false
      },
      {
        "type": "error",
        "name": "AccessControlBadConfirmation",
        "inputs": []
      },
      {
        "type": "error",
        "name": "AccessControlUnauthorizedAccount",
        "inputs": [
          {
            "name": "account",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "neededRole",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      },
      {
        "type": "error",
        "name": "FailedCall",
        "inputs": []
      },
      {
        "type": "error",
        "name": "TimelockInsufficientDelay",
        "inputs": [
          {
            "name": "delay",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "minDelay",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "TimelockInvalidOperationLength",
        "inputs": [
          {
            "name": "targets",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "payloads",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "values",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "TimelockUnauthorizedCaller",
        "inputs": [
          {
            "name": "caller",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "type": "error",
        "name": "TimelockUnexecutedPredecessor",
        "inputs": [
          {
            "name": "predecessorId",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      },
      {
        "type": "error",
        "name": "TimelockUnexpectedOperationState",
        "inputs": [
          {
            "name": "operationId",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "expectedStates",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      }
    ],
    "profile": {
      "bytes": 6550,
      "groups": [],
      "hash": "0xd1028e80801b2dc3f558ef36aae5dc2682adddbfdadb11ffcdf228be61f73a68"
    }
  },
  "SandboxGovernanceConfig": {
    "abi": [
      {
        "type": "constructor",
        "inputs": [
          {
            "name": "timelock_",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "MAX_PAGE_SIZE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "MIN_PAGE_SIZE",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "displayPageSize",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "function",
        "name": "setDisplayPageSize",
        "inputs": [
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
      },
      {
        "type": "function",
        "name": "timelock",
        "inputs": [],
        "outputs": [
          {
            "name": "",
            "type": "address",
            "internalType": "address"
          }
        ],
        "stateMutability": "view"
      },
      {
        "type": "event",
        "name": "DisplayPageSizeChanged",
        "inputs": [
          {
            "name": "previousValue",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          },
          {
            "name": "newValue",
            "type": "uint256",
            "indexed": false,
            "internalType": "uint256"
          }
        ],
        "anonymous": false
      },
      {
        "type": "error",
        "name": "InvalidPageSize",
        "inputs": [
          {
            "name": "value",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "type": "error",
        "name": "InvalidTimelock",
        "inputs": []
      },
      {
        "type": "error",
        "name": "UnauthorizedConfigCaller",
        "inputs": [
          {
            "name": "caller",
            "type": "address",
            "internalType": "address"
          }
        ]
      }
    ],
    "profile": {
      "bytes": 489,
      "groups": [
        [
          {
            "start": 150,
            "length": 32
          },
          {
            "start": 227,
            "length": 32
          }
        ]
      ],
      "hash": "0xd3e5cf6f9711c948e501dd013f393fdcba70568085f3c1372872a88614425fb7"
    }
  }
} as const;
