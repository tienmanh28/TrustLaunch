# TrustLaunch Phase 1 Contracts

This workspace contains the locally tested Phase 1 contract core and reproducible deployment tooling. Deployment and the complete success path have been exercised on Anvil. No Sepolia deployment exists yet.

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

## Deployment configuration

Copy `.env.example` to an ignored `.env`, then load the variables into your shell. `PRIVATE_KEY`, RPC credentials, and explorer API keys must never be committed, passed to the browser, or printed in documentation.

The deployment script validates `EXPECTED_CHAIN_ID` before broadcasting. Token amounts use raw six-decimal units. The sample deploys two milestones; `MILESTONE_ONE_ALLOCATION` must be greater than zero and less than `FUNDING_GOAL`, and the second allocation is the exact remainder. Deadlines are calculated from the mined deployment timestamp and must increase in this order:

```text
deployment < funding deadline < milestone 1 deadline < milestone 2 deadline
```

`CREATOR_ADDRESS` defaults to the broadcaster. `REVIEWER_ADDRESS` is mandatory and must differ from the creator.

## Reproduce on Anvil

Start a clean local chain in terminal one:

```bash
anvil
```

In terminal two, use development-only values printed by that Anvil process. Never reuse a real key:

```bash
cd contracts
export PRIVATE_KEY="<anvil development key>"
export REVIEWER_ADDRESS="<a different anvil account>"
export EXPECTED_CHAIN_ID=31337
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch \
  --rpc-url http://127.0.0.1:8545 \
  --broadcast
bun script/export-deployment.ts --network anvil --chain-id 31337
```

The verified local smoke sequence is: contributor `faucet` → `approve` → `contribute`; anyone `activateProject`; creator `submitEvidence`; reviewer `approveMilestone`; anyone `finalizeMilestone`; creator `withdrawReleasedFunds`. Repeat milestone operations for milestone 2. The expected terminal values are `projectState = Completed`, `totalCreatorWithdrawn = fundingGoal`, and escrow token balance `0`.

## Deploy to Sepolia

First confirm that the broadcaster address has Sepolia ETH and that the creator/reviewer addresses are correct. Then explicitly select Sepolia:

```bash
export EXPECTED_CHAIN_ID=11155111
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast
bun script/export-deployment.ts --network sepolia --chain-id 11155111
```

If an explorer API key is available, add `--verify --etherscan-api-key "$ETHERSCAN_API_KEY"` to the Foundry command. Verification status must be reported separately from successful deployment.

The exporter reads the real Foundry broadcast receipt and writes `deployments/sepolia/manifest.json` plus exact ABI arrays. The manifest records chain ID, addresses, deployment transaction hashes, block numbers, constructor arguments, and the current Git commit. Never create this directory with placeholder values.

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
