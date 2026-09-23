# TrustLaunch

English | [Tiếng Việt](./README.vi.md)

**Verifiable Milestone Funding & Research Launchpad**

TrustLaunch is an educational and portfolio project exploring how milestone escrow can make project and research funding more transparent. Contributors should not need to release an entire budget before agreed work is reviewed; creators should have explicit delivery stages; and every settlement-critical transition should eventually be auditable on an EVM network.

> **Current status:** React frontend demo plus a locally tested Phase 1 Solidity core. `MockUSDC` and `MilestoneEscrow` are implemented and tested with Foundry, but they are not deployed and the frontend is not connected to them. Browser wallet, transaction, voting, release, and refund flows remain simulations.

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

### Mocked or simulated

- wallet connection, address, Sepolia network, ETH/Mock USDC balances;
- project creation and contract deployment;
- ERC-20 approval and contribution;
- evidence submission, milestone voting, release, termination, and refund;
- contract addresses, transaction hashes, events, explorer links, and transaction history.

### Implemented locally, not deployed or integrated

- all-or-nothing ERC-20 funding with actual-received accounting;
- immutable creator, designated reviewer, milestone allocations, criteria hashes, and deadlines;
- sequential evidence submission, approve/reject, one retry, and permissionless timeout processing;
- pull-based creator withdrawals and pro-rata refunds of never-released escrow;
- custom errors, lifecycle events, safe token calls, and reentrancy guards.

### Planned

- deployment of `MilestoneEscrow` and Mock USDC to an EVM testnet;
- real wallet/contract integration and event indexing;
- reviewer/curator staking, review rounds, challenges, and reputation;
- optional project-token vesting and limited governance;
- evidence signatures/attestations and justified credentials;
- optional account abstraction and educational PoW/PoS tools.

No public deployment, deployment script/manifest, frontend Web3 integration, backend, database, or indexer exists yet. Build artifacts are local and Git-ignored.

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
| React, TypeScript, Vite | Typed EVM frontend client |
| Tailwind CSS | EIP-1193 + typed EVM client |
| React Router | Sepolia deployments |
| React Context + `localStorage` | Event indexer and optional evidence storage |
| Solidity 0.8.30 and Foundry | Contract ABI/deployment manifests |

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
bun run build
bun run preview
```

`bun run lint` currently runs `tsc --noEmit`; ESLint is not configured.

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

## Documentation

- [Documentation index](./docs/README.md) — map of the maintained design documents.
- [Product specification](./docs/PRODUCT_SPEC.md) — users, problems, module status, demo scope, and commercial options.
- [Protocol design](./docs/PROTOCOL_DESIGN.md) — boundaries, state machines, roles, events, invariants, threats, and trust assumptions.
- [Roadmap](./docs/ROADMAP.md) — six implementation phases with acceptance criteria.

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
