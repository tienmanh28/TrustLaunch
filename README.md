# TrustLaunch

English | [Tiếng Việt](./README.vi.md)

**Verifiable Milestone Funding & Research Launchpad**

TrustLaunch is an educational and portfolio project exploring how milestone escrow can make project and research funding more transparent. Contributors should not need to release an entire budget before agreed work is reviewed; creators should have explicit delivery stages; and every settlement-critical transition should eventually be auditable on an EVM network.

> **Current status:** Demo Mode remains available without a wallet. The Phase 1 contracts and separate viem-powered Sepolia Mode are implemented locally. On Sepolia, the success path completed both milestones with 12 verified receipts; a separate refund-test escrow received 100/1,000 mUSDC, entered refund mode after the deadline, and returned the full 100 mUSDC. A read-only call from the same contributor confirmed that a second claim reverts. Post-claim browser reload and other browser evidence remain open, so Phase 1 is not complete. The Phase 2 registry/factory is tested locally and not deployed.

## Why TrustLaunch?

Traditional crowdfunding can require contributors to trust that an up-front payment will be used as promised. TrustLaunch proposes a smaller trust boundary:

1. contributors fund an escrow;
2. the creator delivers an agreed milestone;
3. evidence is committed and reviewed;
4. a valid decision releases that milestone allocation or follows a refund/failure path.

Blockchain is intended for custody, accounting, authorization, hashes, and state transitions. Project descriptions, images, evidence files, search, notifications, and analytics remain off-chain. A chain can prove that a key signed data and that a contract executed; it cannot prove that research is correct or work is high quality.

## Repository Status

### Implemented

- React 19, TypeScript, Vite 8, and Tailwind CSS 4 frontend;
- responsive home, explore, project detail, create, contributor dashboard, founder dashboard, activity, and 404 pages;
- reusable UI components, modals, toasts, tabs, filters, validation, loading, empty, and error states;
- browser-persisted demo projects and milestone workflows;
- route-level code splitting.
- a self-contained Foundry workspace with six-decimal `MockUSDC` and `MilestoneEscrow`;
- unit, fuzz, and stateful invariant tests for Phase 1 accounting and liveness exits.
- Foundry deployment/export tooling verified against a real local Anvil broadcast;
- a separate Sepolia Mode with injected-wallet connection, network checks, contract reads, transaction simulation, receipt tracking, explorer links, and every Phase 1 write action;
- frontend risk tests for wrong network, rejected signatures, reverted receipts, approval ordering, and fresh reload reads.
- local deployment preflight/smoke automation and GitHub Actions CI for frontend and contracts.
- a local Phase 2 `ProjectRegistry` that deploys and registers independent escrow contracts by deterministic creator-and-slug IDs, with Foundry tests.

### Mocked or simulated

The existing multi-project catalog and dashboards remain Demo Mode. Within those pages, the following are simulated:

- wallet connection, address, Sepolia network, ETH/Mock USDC balances;
- project creation and contract deployment;
- ERC-20 approval and contribution;
- evidence submission, milestone voting, release, termination, and refund;
- contract addresses, transaction hashes, events, explorer links, and transaction history.

### Implemented locally, not yet verified on Sepolia

- all-or-nothing ERC-20 funding with actual-received accounting;
- immutable creator, designated reviewer, milestone allocations, criteria hashes, and deadlines;
- sequential evidence submission, approve/reject, one retry, and permissionless timeout processing;
- pull-based creator withdrawals and pro-rata refunds of never-released escrow;
- custom errors, lifecycle events, safe token calls, and reentrancy guards.
- deployment manifest/ABI export from real Foundry broadcast receipts;
- frontend flows for faucet, approve, contribute, activate, evidence, approve/reject, timeout, finalize, withdraw, and refund.
- the Phase 2 registry/factory contract; its creation UI, deployment, metadata storage, and indexer are not implemented yet.

### Planned

- deployment and source verification of `MilestoneEscrow` and Mock USDC on Sepolia;
- live Sepolia end-to-end smoke tests and later event indexing;
- reviewer/curator staking, review rounds, challenges, and reputation;
- optional project-token vesting and limited governance;
- evidence signatures/attestations and justified credentials;
- optional account abstraction and educational PoW/PoS tools.

A Phase 1 sample deployment, real Sepolia addresses/transactions, and a receipt-derived [manifest](./contracts/deployments/sepolia/manifest.json) now exist. There is still no completed browser-to-Sepolia smoke test, backend, database, or indexer. Do not describe the end-to-end product as live or Phase 1 as complete until browser acceptance succeeds.

## Repository Structure

```text
TrustLaunch/
├── frontend/     # React/Vite browser demo and its package/config files
├── contracts/    # Independent Foundry workspace, Solidity sources, and tests
├── docs/         # Product specification, protocol design, and roadmap
├── README.md     # Main project entry point
├── README.vi.md  # Vietnamese project entry point
└── .gitignore    # Repository-wide generated-file rules
```

There is no `backend/`, `database/`, `scripts/`, or infrastructure module because the repository does not currently implement one. Planned architecture in the documents is not represented as empty source directories.

## Proposed Architecture

```mermaid
flowchart LR
    W[Wallet] --> UI[React application]
    UI --> RPC[EVM RPC]
    RPC --> ESC[MilestoneEscrow]
    ESC -- events --> IDX[Indexer]
    IDX --> UI
    UI --> STORE[Off-chain evidence storage]
    STORE -- URI/content --> UI
    UI -- evidence hash --> ESC
```

The first on-chain implementation will intentionally be small. Reviewer staking, governance, vesting, NFTs, and ERC-4337 are later phases rather than prerequisites.

## Milestone Escrow Concept

```mermaid
stateDiagram-v2
    [*] --> Funding
    Funding --> Active
    Funding --> Refundable
    Active --> EvidenceSubmitted
    EvidenceSubmitted --> Approved
    EvidenceSubmitted --> Rejected
    Rejected --> Active: retry allowed
    Rejected --> Refundable: terminal failure
    Approved --> Released
    Released --> Completed: final milestone
```

Phase 1 uses one immutable designated reviewer, distinct from the creator. Reviewer silence has a permissionless timeout path, and contract transitions—not UI controls—enforce permissions and accounting.

## Reviewer Staking Proposal

Reviewer staking is future **application-level staking**, not Ethereum validator staking. A reviewer deposits principal, part of it is locked during a review, and valid participation may earn separately accounted rewards. Rewards should come from explicit milestone review fees, a pre-funded pool, protocol fees, or finalized slashing—not uncontrolled minting.

Example: 100 tokens staked plus 10 earned tokens means 100 principal and 10 reward. The protocol must never silently spend reviewer principal to cover reward liabilities.

## Trust and Security Model

The Phase 1 contracts use explicit authorization, checks-effects-interactions, pull payments, accounting invariants, bounded deployment inputs, and explicit deadlines. Phase 1 has no administrator or emergency withdrawal power.

Users will still need to trust evidence availability, reviewer competence and independence, the supported token contract, and wallet/RPC software. Staking, reputation, and challenges can reduce selected risks; they do not eliminate human judgment or Sybil/collusion risk.

## Technology

| Current | Planned |
|---|---|
| React, TypeScript, Vite | Event indexer and evidence storage |
| Tailwind CSS | Multi-project on-chain discovery |
| React Router | Deployment registry |
| React Context + `localStorage` in Demo Mode | Indexed on-chain views |
| viem + EIP-1193 | Account abstraction experiments |
| Solidity 0.8.30 and Foundry | Later reviewer mechanisms |

The Solidity core currently uses Solidity 0.8.30 and Foundry. It is self-contained and does not require an external Solidity library dependency.

Some currently declared packages are inherited from the original template and are not used by application code, including `@google/genai`, `express`, `dotenv`, and `motion`.

## Run Locally

Prerequisites: [Bun](https://bun.sh/) and a modern browser.

```bash
cd frontend
bun install
bun run dev
```

Open `http://localhost:3000`.

Build and type-check:

```bash
bun run lint
bun run test
bun run build
bun run preview
```

`bun run lint` currently runs `tsc --noEmit`; ESLint is not configured.

## Demo Mode and Sepolia Mode

- All existing catalog, dashboard, and project pages are explicitly **Demo Mode** and use browser mock state.
- `/sepolia` is explicitly **Sepolia Mode**. It never invents contract addresses or transaction hashes and reconstructs financial state from RPC reads after reload.
- Each Sepolia snapshot is pinned to one block. If receipt lookup times out after a transaction was sent, the UI keeps its real hash and marks confirmation as unknown; check the explorer before retrying.
- Sepolia Mode stays in an unconfigured state until a real deployment provides `VITE_SEPOLIA_MOCK_USDC_ADDRESS`, `VITE_SEPOLIA_ESCROW_ADDRESS`, and `VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK` in `frontend/.env.local`. Read the escrow deployment block from `contracts/deployments/sepolia/manifest.json`. Event history loads in 2,000-block pages back to that block; a log-query failure leaves financial state available. `VITE_SEPOLIA_RPC_URL` is optional when a public transport is acceptable.
- Never place a deployer private key in a `VITE_` variable or any frontend file.

Roles are immutable: the creator submits evidence and withdraws credited releases; the designated reviewer approves/rejects; contributors fund and claim eligible refunds; activation, finalization, and timeout processing are permissionless.

## Tests

Install Foundry if it is not already available:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

Run the contract suite:

```bash
cd contracts
forge build
forge test
```

The suite includes unit tests, 512-run fuzz cases, and stateful invariant tests. See [`contracts/README.md`](./contracts/README.md) for the approved Phase 1 rules and test commands.

Before any Sepolia broadcast, `bun script/preflight-sepolia.ts` must report `ready`. Every deployment change must also pass the automated Anvil runner documented in the contracts README.

## Documentation

- [Documentation index](./docs/README.md) — map of the maintained design documents.
- [Product specification](./docs/PRODUCT_SPEC.md) — users, problems, module status, demo scope, and commercial options.
- [Protocol design](./docs/PROTOCOL_DESIGN.md) — boundaries, state machines, roles, events, invariants, threats, and trust assumptions.
- [Roadmap](./docs/ROADMAP.md) — six implementation phases with acceptance criteria.
- [Sepolia smoke test](./docs/SEPOLIA_SMOKE_TEST.md) — browser wallet acceptance steps and evidence to record before closing Phase 1.
- [Phase 2 registry design](./docs/PHASE2_REGISTRY_DESIGN.md) — project IDs, metadata commitments, discovery events, and remaining work.
- [Security model (Vietnamese)](./docs/SECURITY_MODEL.vi.md) — assets, attack paths, current controls, test evidence, and production gates.

## Roadmap Summary

1. Minimal milestone escrow.
2. Multi-project registry and event-driven application.
3. Reviewer registry, reviews, and bounded staking.
4. Challenges, objective slashing, and reputation.
5. Optional project-token vesting and limited governance.
6. Credentials, account-abstraction experiments, and research tools.

## CV / Portfolio Description

### Current truthful description

> Built a responsive React and TypeScript prototype for milestone-based research funding and implemented a Foundry-tested Solidity escrow core with actual-received ERC-20 accounting, immutable milestone rules, designated-reviewer decisions, permissionless timeout exits, pull-based releases/refunds, fuzz testing, and stateful accounting invariants.

### Target description after the roadmap

> Built and tested an EVM-based milestone funding protocol with ERC-20 escrow, verifiable evidence commitments, event-indexed React workflows, accountable reviewer staking and challenges, pull-based releases/refunds, token vesting, and optional on-chain credentials, supported by fuzz and invariant testing.

The target description must not be used until those features are demonstrably implemented.

## Scope

TrustLaunch is currently an educational portfolio project, not audited financial software. Do not use the current demo with real assets.
