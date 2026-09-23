# TrustLaunch Phase 1 Contracts

This workspace contains the locally tested Phase 1 contract core. It has not been deployed and is not connected to the React frontend.

## Requirements

- Foundry with Solidity 0.8.30 support.
- No external Solidity library dependencies are required.

Install Foundry when needed:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

## Commands

```bash
forge fmt --check
forge build
forge test
forge test -vv
```

Generated `out/`, `cache/`, and future `broadcast/` directories are ignored by Git.

## Contracts

- `src/mocks/MockUSDC.sol`: six-decimal demo token with a 1,000 mUSDC faucet amount, one-day cooldown, and 10,000 mUSDC lifetime cap per address.
- `src/MilestoneEscrow.sol`: one-project escrow with immutable roles, funding configuration, milestone allocations, criteria hashes, and deadlines.
- `src/libraries/SafeTransferLib.sol`: accepts standard ERC-20 return values and tokens that return no value.
- `src/libraries/ReentrancyGuard.sol`: protects token-moving entry points.

## Approved rules

- Funding is all-or-nothing and capped at the exact funding goal.
- Contributions are measured by token balance delta, not the requested amount.
- Anyone may activate once the goal is met or trigger refunds after an unsuccessful funding deadline.
- Milestones are sequential and their allocations sum to the funding goal.
- The creator submits a bounded URI and nonzero evidence hash.
- The immutable designated reviewer can approve or reject before the review deadline.
- Reviewer timeout counts as rejection and can be processed by anyone.
- The creator receives one retry after the first rejection/timeout.
- Second rejection/timeout, initial creator timeout, or retry timeout makes the uncredited escrow refundable.
- Finalized release credit is reserved for the creator and cannot be refunded later.
- Creator withdrawals and contributor refunds are pull payments.
- There is no admin, pause, fee, rescue, staking, challenge, NFT, vesting, DAO, indexer, or backend.

## Accounting

The supported demo token is non-rebasing and charges no outgoing transfer fee.

```text
contractBalance + totalCreatorWithdrawn + totalRefunded == totalContributed
creatorWithdrawable + totalCreatorWithdrawn == totalReleaseCredited
remainingRefundPool + totalRefunded == refundPool
totalReleaseCredited + refundPool <= totalContributed
```

On terminal failure, `refundPool = totalContributed - totalReleaseCredited`. Refund claims reduce `remainingRefundPool` and `remainingRefundPrincipal` together. The final claimant receives integer-division dust.

## Trust assumptions

The designated reviewer is centralized in Phase 1. They can approve misleading evidence or delay until the review timeout. They cannot withdraw escrow, change immutable milestone terms, bypass the state machine, or prevent eventual timeout processing. Reviewer staking, challenges, replacement, and decentralized governance remain future work.

## Test coverage

- role and state authorization;
- deadline boundaries;
- actual tokens received from transfer-tax behavior;
- explicit rejection and one retry;
- funding, creator, reviewer, and retry timeout exits;
- double finalization, over-withdrawal, and double refund prevention;
- released funds excluded from later refunds;
- multiple-contributor/allocation fuzzing;
- stateful conservation and backing invariants.
