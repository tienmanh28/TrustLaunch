# TrustLaunch Contracts

> **Current state (2026-12-24).** The v2 contracts are deployed on Sepolia and their source is verified: addresses in [`deployments/11155111/v2.json`](./deployments/11155111/v2.json), links in the [evidence record](../docs/evidence/v2-deploy-20261223/README.md#4-verify-source). Phases 1 to 6 were deployed there earlier; v1 of the core contracts is the Phase 3 and Phase 6 set that v2 replaces; see [PROJECT_STATUS](../PROJECT_STATUS.md). The notes below were written during Phases 1, 2 and 5 and keep their original wording, so statements such as "not deployed" describe the day they were written. Deployed sources must not be edited: tests compare them with the live bytecode.

**P5-02 local candidate:** optional fixed-supply [ProjectToken](./src/ProjectToken.sol), using pinned OpenZeppelin ERC20/ERC20Votes. [P5-01 review and P5-02 integration notes](../docs/PHASE5_P501_REVIEW_AND_P502.vi.md) cover constructor bounds, security, fixture deployment and P5-03 handoff. No Phase5 deployment or LIVE acceptance is claimed; the older Phase1/2 description below retains its original checkpoint scope.

**P5-03 local candidate:** [ProjectVestingVault](./src/ProjectVestingVault.sol) adds a fixed allocation, immutable beneficiary, one-time exact funding before start, and permissionless claims only to that beneficiary. [Vesting notes](../docs/PHASE5_P503_VESTING.vi.md) define cliff catch-up, token assumptions, locked accidental surplus and P5-04 integration. No deployment, public wallet exposure or governance permission is added.

This workspace contains the locally tested Phase 1 escrow core, reproducible deployment tooling, and a locally tested Phase 2 registry/factory. The Phase 1 deployment and complete success path have been exercised on Anvil. A sample MockUSDC and MilestoneEscrow are deployed on Sepolia; Phase 1 acceptance passed with receipt, bytecode, test, and browser Reload evidence (see [the acceptance report](../docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md)). Phase 2 is not deployed on Sepolia.

## Requirements

- Foundry with Solidity 0.8.30 support.
- Legacy contracts are self-contained. ProjectToken uses the vendored, unmodified OpenZeppelin5.7.0 import closure; exact commit, MIT license and file hashes are in [SOURCE.json](./lib/openzeppelin-contracts/SOURCE.json). No download or submodule initialization is required to build this candidate.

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
bun script/smoke-anvil.ts
```

The smoke runner reads the real Anvil manifest, uses three distinct unlocked accounts, records every receipt in the ignored `deployments/anvil/smoke-report.json`, and asserts the terminal accounting. Its sequence is: contributor `faucet` → `approve` → `contribute`; anyone `activateProject`; creator `submitEvidence`; reviewer `approveMilestone`; anyone `finalizeMilestone`; creator `withdrawReleasedFunds`. It repeats milestone operations for milestone 2. The expected terminal values are `projectState = Completed`, `totalCreatorWithdrawn = fundingGoal`, and escrow token balance `0`.

## Deploy to Sepolia

Run the preflight gate first. It checks required variables, RPC chain ID, deployer balance, creator/reviewer separation, funding bounds, allocation conservation, increasing deadlines, and uint64 limits without printing the RPC URL or private key:

```bash
bun script/preflight-sepolia.ts
```

Only after it reports `"status": "ready"`, explicitly select Sepolia and broadcast:

```bash
export EXPECTED_CHAIN_ID=11155111
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast
bun script/export-deployment.ts --network sepolia --chain-id 11155111
```

If an explorer API key is available, add `--verify --etherscan-api-key "$ETHERSCAN_API_KEY"` to the Foundry command. Verification status must be reported separately from successful deployment.

The exporter reads the real Foundry broadcast receipt and writes `deployments/sepolia/manifest.json` plus exact ABI arrays. Before writing, it checks the requested network and broadcast chain ID, successful receipts, matching transaction hashes and addresses, and the escrow's token constructor argument. The manifest records chain ID, addresses, deployment transaction hashes, block numbers, constructor arguments, and the current Git commit. Run deployment from a clean, committed source tree so that this commit identifies the deployed code; the exporter cannot prove source equivalence from a receipt alone. Never create this directory with placeholder values.

### Verified Sepolia sample (2026-09-24)

Source checkpoint: `0bac4537a80b91cb477935fb0e9cefde80eec1a7`. Both creation receipts succeeded on chain `11155111`; each address has bytecode. The escrow reads back the deployed MockUSDC as its funding token, the configured creator/reviewer, a 1,000 mUSDC goal, and 400/600 mUSDC milestones. Exact constructor arguments, transaction hashes, and deployment blocks are in [`deployments/sepolia/manifest.json`](./deployments/sepolia/manifest.json); the exported ABIs are in `deployments/sepolia/abi/`.

| Contract | Address | Creation transaction | Block |
|---|---|---|---:|
| MockUSDC | [0xb6e887c91aee5bf543545ccdf2df717844ecd609](https://sepolia.etherscan.io/address/0xb6e887c91aee5bf543545ccdf2df717844ecd609) | [0x444f2b7598afff4dee3ceed852219089d61dc85098b07e72bd0f335bc108d254](https://sepolia.etherscan.io/tx/0x444f2b7598afff4dee3ceed852219089d61dc85098b07e72bd0f335bc108d254) | 11769037 |
| MilestoneEscrow | [0x7c9dd360fc255daf4b1415839a57aafb4a36c6e7](https://sepolia.etherscan.io/address/0x7c9dd360fc255daf4b1415839a57aafb4a36c6e7) | [0xc08f25e02d51b57684003b4a4178bd35172a9f60e84b6c9d2ab70ec794565247](https://sepolia.etherscan.io/tx/0xc08f25e02d51b57684003b4a4178bd35172a9f60e84b6c9d2ab70ec794565247) | 11769038 |

To reproduce the deployment procedure for a **new** Sepolia sample from a committed tree, use the commands below from `contracts/`. This broadcasts new transactions and will produce new addresses; do not rerun it merely to inspect the existing sample. A 64-character hex private key without `0x` works in `cast` preflight but must be prefixed for Foundry's `vm.envUint`; the shell normalization below changes only the current process, not `.env`.

```bash
bun --env-file=.env script/preflight-sepolia.ts
forge fmt --check
forge build
forge test
set +x
set -a
source .env
set +a
if [[ "$PRIVATE_KEY" =~ ^[[:xdigit:]]{64}$ ]]; then export PRIVATE_KEY="0x${PRIVATE_KEY}"; fi
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch --rpc-url "$SEPOLIA_RPC_URL"
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch --rpc-url "$SEPOLIA_RPC_URL" --broadcast --slow
bun script/export-deployment.ts --network sepolia --chain-id 11155111
```

No `ETHERSCAN_API_KEY` was configured for this sample, so explorer source verification is pending; successful deployment and bytecode checks do not imply verified source. Browser success/refund smoke testing is a separate acceptance gate and Phase 1 is not yet complete.

## Contracts

- `src/mocks/MockUSDC.sol`: six-decimal demo token with a 1,000 mUSDC faucet amount, one-day cooldown, and 10,000 mUSDC lifetime cap per address.
- `src/MilestoneEscrow.sol`: one-project escrow with immutable roles, funding configuration, milestone allocations, criteria hashes, and deadlines.
- `src/ProjectRegistry.sol`: Phase 2 registry/factory that deploys independent Phase 1 escrows under deterministic creator-and-slug project IDs. This contract is not part of the current deployment script or frontend.
- `src/libraries/SafeTransferLib.sol`: accepts standard ERC-20 return values and tokens that return no value.
- `src/libraries/ReentrancyGuard.sol`: protects token-moving entry points.

## Phase 2 registry preview

`ProjectRegistry` fixes one supported token at deployment and allows any creator to deploy an escrow with a canonical lowercase slug and an immutable metadata hash/URI. It stores no contributor funds and has no administrator. See [Phase 2 registry design](../docs/PHASE2_REGISTRY_DESIGN.md) for identity rules, metadata policy, indexing plan, and remaining acceptance gates. Run `forge test --match-contract ProjectRegistryTest` for its focused suite.

To verify actual deployment and two independent projects through local RPC, start a **fresh** Anvil chain on port 18545 in terminal one:

```bash
anvil --silent --host 127.0.0.1 --port 18545 --chain-id 31337
```

In terminal two, from the repository root:

```bash
cd frontend
bun run smoke:registry-anvil
```

The script uses only Anvil's unlocked development accounts and the Foundry build artifacts. It checks successful deployment receipts and bytecode, creation events and canonical IDs, creator/reviewer roles, duplicate rejection, independent contribution balances, and the registry's lack of privileged milestone approval or withdrawal. It prints a report with real local transaction hashes; Anvil addresses and hashes are ephemeral and are not a Sepolia deployment manifest. Set `ANVIL_RPC_URL` when using another local port.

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
