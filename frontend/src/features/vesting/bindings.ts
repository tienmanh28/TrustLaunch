// Generated from Foundry artifacts by scripts/export-vesting-bindings.ts. Do not edit.
export const vestingVaultAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "asset_",
        "type": "address",
        "internalType": "contract IERC20"
      },
      {
        "name": "beneficiary_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "allocation_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "start_",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "cliff_",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "end_",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "allocation",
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
    "name": "asset",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract IERC20"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "beneficiary",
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
    "name": "claim",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "cliff",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "end",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fund",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "funded",
    "inputs": [],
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
    "name": "fundedAllocation",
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
    "name": "releasable",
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
    "name": "released",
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
    "name": "start",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "vestedAmount",
    "inputs": [
      {
        "name": "timestamp",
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
    "type": "event",
    "name": "Claimed",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "beneficiary",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "totalReleased",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Funded",
    "inputs": [
      {
        "name": "funder",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AlreadyFunded",
    "inputs": []
  },
  {
    "type": "error",
    "name": "FundingWindowClosed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidAllocation",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidAsset",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidBeneficiary",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSchedule",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotFunded",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NothingToRelease",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SafeERC20FailedOperation",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnexpectedTokenBalanceChange",
    "inputs": []
  }
] as const;
export const vestingTokenAbi = [
  {
    "type": "function",
    "name": "balanceOf",
    "inputs": [
      {
        "name": "account",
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
    "name": "decimals",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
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
    "name": "symbol",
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
    "type": "error",
    "name": "CheckpointUnorderedInsertion",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ECDSAInvalidSignature",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ECDSAInvalidSignatureLength",
    "inputs": [
      {
        "name": "length",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ECDSAInvalidSignatureS",
    "inputs": [
      {
        "name": "s",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20ExceededSafeSupply",
    "inputs": [
      {
        "name": "increasedSupply",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "cap",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InsufficientAllowance",
    "inputs": [
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "allowance",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "needed",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InsufficientBalance",
    "inputs": [
      {
        "name": "sender",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "balance",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "needed",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidApprover",
    "inputs": [
      {
        "name": "approver",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidReceiver",
    "inputs": [
      {
        "name": "receiver",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidSender",
    "inputs": [
      {
        "name": "sender",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidSpender",
    "inputs": [
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC5805FutureLookup",
    "inputs": [
      {
        "name": "timepoint",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "clock",
        "type": "uint48",
        "internalType": "uint48"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC6372InconsistentClock",
    "inputs": []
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
    "name": "InvalidShortString",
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
    "name": "VotesExpiredSignature",
    "inputs": [
      {
        "name": "expiry",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  }
] as const;
export const vestingVaultRuntime = {
  "bytes": 3841,
  "ranges": [
    {
      "start": 238,
      "length": 32
    },
    {
      "start": 321,
      "length": 32
    },
    {
      "start": 384,
      "length": 32
    },
    {
      "start": 433,
      "length": 32
    },
    {
      "start": 489,
      "length": 32
    },
    {
      "start": 528,
      "length": 32
    },
    {
      "start": 618,
      "length": 32
    },
    {
      "start": 672,
      "length": 32
    },
    {
      "start": 730,
      "length": 32
    },
    {
      "start": 780,
      "length": 32
    },
    {
      "start": 821,
      "length": 32
    },
    {
      "start": 866,
      "length": 32
    },
    {
      "start": 918,
      "length": 32
    },
    {
      "start": 954,
      "length": 32
    },
    {
      "start": 1141,
      "length": 32
    },
    {
      "start": 1277,
      "length": 32
    },
    {
      "start": 1322,
      "length": 32
    },
    {
      "start": 1465,
      "length": 32
    },
    {
      "start": 1499,
      "length": 32
    },
    {
      "start": 1559,
      "length": 32
    },
    {
      "start": 1695,
      "length": 32
    },
    {
      "start": 1740,
      "length": 32
    },
    {
      "start": 1958,
      "length": 32
    },
    {
      "start": 2123,
      "length": 32
    },
    {
      "start": 2218,
      "length": 32
    },
    {
      "start": 2365,
      "length": 32
    },
    {
      "start": 2485,
      "length": 32
    },
    {
      "start": 2521,
      "length": 32
    },
    {
      "start": 2580,
      "length": 32
    },
    {
      "start": 2727,
      "length": 32
    },
    {
      "start": 2845,
      "length": 32
    },
    {
      "start": 2907,
      "length": 32
    },
    {
      "start": 2998,
      "length": 32
    }
  ],
  "groups": [
    [
      {
        "start": 384,
        "length": 32
      },
      {
        "start": 1141,
        "length": 32
      },
      {
        "start": 1322,
        "length": 32
      },
      {
        "start": 1465,
        "length": 32
      },
      {
        "start": 1559,
        "length": 32
      },
      {
        "start": 1740,
        "length": 32
      },
      {
        "start": 2218,
        "length": 32
      },
      {
        "start": 2365,
        "length": 32
      },
      {
        "start": 2485,
        "length": 32
      },
      {
        "start": 2580,
        "length": 32
      },
      {
        "start": 2727,
        "length": 32
      }
    ],
    [
      {
        "start": 321,
        "length": 32
      },
      {
        "start": 1277,
        "length": 32
      },
      {
        "start": 1499,
        "length": 32
      },
      {
        "start": 1695,
        "length": 32
      },
      {
        "start": 1958,
        "length": 32
      }
    ],
    [
      {
        "start": 433,
        "length": 32
      },
      {
        "start": 618,
        "length": 32
      },
      {
        "start": 780,
        "length": 32
      },
      {
        "start": 821,
        "length": 32
      },
      {
        "start": 2521,
        "length": 32
      },
      {
        "start": 2845,
        "length": 32
      },
      {
        "start": 2907,
        "length": 32
      },
      {
        "start": 2998,
        "length": 32
      }
    ],
    [
      {
        "start": 489,
        "length": 32
      },
      {
        "start": 866,
        "length": 32
      },
      {
        "start": 918,
        "length": 32
      },
      {
        "start": 2123,
        "length": 32
      }
    ],
    [
      {
        "start": 238,
        "length": 32
      },
      {
        "start": 672,
        "length": 32
      }
    ],
    [
      {
        "start": 528,
        "length": 32
      },
      {
        "start": 730,
        "length": 32
      },
      {
        "start": 954,
        "length": 32
      }
    ]
  ],
  "hash": "0x58825f706714ae4a8dfeacd34ef3de76cd1c45e6ffee07adbf5428059870e259"
} as const;
export const vestingTokenRuntime = {
  "bytes": 6658,
  "ranges": [
    {
      "start": 2314,
      "length": 32
    },
    {
      "start": 2357,
      "length": 32
    },
    {
      "start": 4101,
      "length": 32
    },
    {
      "start": 4143,
      "length": 32
    },
    {
      "start": 4185,
      "length": 32
    },
    {
      "start": 4266,
      "length": 32
    },
    {
      "start": 4306,
      "length": 32
    }
  ],
  "groups": [
    [
      {
        "start": 4185,
        "length": 32
      }
    ],
    [
      {
        "start": 4143,
        "length": 32
      }
    ],
    [
      {
        "start": 4101,
        "length": 32
      }
    ],
    [
      {
        "start": 4266,
        "length": 32
      }
    ],
    [
      {
        "start": 4306,
        "length": 32
      }
    ],
    [
      {
        "start": 2314,
        "length": 32
      }
    ],
    [
      {
        "start": 2357,
        "length": 32
      }
    ]
  ],
  "hash": "0x992e9dc8de877a0635d9c3ec3bddc90a5c83db5129d7a3d386065398de19dcd4"
} as const;
