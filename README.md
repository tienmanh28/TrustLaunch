# TrustLaunch — Verifiable Milestone Funding & Research Launchpad

An educational EVM application for funding projects through reviewed milestones, with escrow accounting, verifiable evidence commitments and staked reviewers.

[Hosted demo](https://trustlaunch.pages.dev) · [Engineering documentation](./docs/README.md) · [Tiếng Việt](./README.vi.md)

**Status — 2026-11-02:** Original Phase 3 acceptance remains **PARTIAL**: G1 independent execution provenance and original G7 are **BLOCKED**; G2–G6 retain their accepted PASS scopes. The exact V2 preview and disclosed exceptions have **Owner-approved revised-scope acceptance**, without turning original G1 into PASS. See the [closure report](./docs/PHASE3_CLOSURE_2026-11-02.vi.md), [evidence index](./docs/PHASE3_EVIDENCE_INDEX.json) and [portfolio scope](./docs/PORTFOLIO_RELEASE_V1_0_READINESS.vi.md). Phase 4 remains separate and PARTIAL at operational seal 90 (32 finalized transactions; Primary-overturn SubmitEvidence pending at the recorded check). The [offline verifier candidate](./docs/PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md) passes isolated checks; it does not activate Phase 4 wallet flows or establish LIVE acceptance. This is a testnet portfolio project, not audited financial software or a mainnet service.

**Historical checkpoint — 2026-10-11:** Phase 3 reviewer staking and coordination were implemented locally, with recorded Sepolia evidence. That checkpoint described attempt #2 as accepted before its timeout execution. Later evidence and the current closure above supersede that pending status. Hosted and local revisions may differ.

## Why milestone funding?

Contributors can fund explicit delivery stages rather than rely only on an up-front promise. Creators submit evidence; the protocol records review and settlement transitions. On-chain accounting makes custody inspectable. It does not prove research quality or reviewer competence.

## What is implemented

- **Funding and escrow:** ERC-20 contributions, milestone allocations, lifecycle transitions, creator withdrawal credits and eligible contributor refunds.
- **Evidence:** hashes and URIs committed on-chain, with public IPFS metadata/evidence readback before submission.
- **Review coordination:** proposals, acceptance, attempt-specific evidence/deadline snapshots and collateral locking.
- **Staking and settlement:** separately accounted principal, collateral and compensation credits; inactivity slashing settles a lock once and credits the creator without an automatic payout.
- **Bounded retry:** another evidence attempt after a first rejection when eligible; terminal failure follows rejection and deadline rules.
- **Wallet UX:** separate Demo and Sepolia modes, network checks, simulation, receipt tracking and fresh chain reads.
- **Engineering checks:** Foundry unit/fuzz/invariant tests, frontend/indexer tests, browser acceptance evidence and GitHub Actions CI.

These claims are supported by local source and dated evidence. Some current work is uncommitted and not yet available on GitHub; see the [current closure and reproducible checks](./docs/PHASE3_CLOSURE_2026-11-02.vi.md). Local tests and a successful CI run do not establish final original live acceptance or certify another hosted build.

## Architecture

```mermaid
flowchart LR
    Wallet[Injected wallet] --> UI[React / TypeScript frontend]
    UI --> RPC[Sepolia RPC]
    RPC --> Registry[ProjectRegistry]
    Registry --> Escrow[MilestoneEscrow]
    RPC --> Coordinator[ReviewCoordinator]
    Coordinator --> Escrow
    Coordinator --> Staking[ReviewerStaking]
    UI --> IPFS[Public IPFS metadata / evidence]
    RPC --> History[Event replay / local SQLite indexer]
    History --> Snapshot[Historical snapshots]
    Snapshot --> UI
```

The indexer lives in `frontend/src/indexer`, with tools in `frontend/scripts`; there is no separate root indexer service. The public frontend combines live RPC reads with historical snapshots and does not require an always-on public indexer server. Historical discovery does not determine financial rights.

| Component | Purpose |
|---|---|
| ProjectRegistry | Project registration and escrow creation |
| MilestoneEscrow | Funding, evidence, milestone decisions, releases and refunds |
| ReviewCoordinator | Review proposals, acceptance, snapshots and settlement coordination |
| ReviewerStaking | Principal, collateral locks and creator slash-credit accounting |
| React frontend | Demo browsing and wallet-driven Sepolia workflows |
| Indexer / snapshot tools | Event replay and historical discovery |

Stack: Solidity 0.8.30, Foundry/Anvil, React, TypeScript, Vite, Tailwind CSS, viem, Bun/SQLite and IPFS. The hosted frontend uses Cloudflare Pages. Wallet integration uses viem and an injected provider; Wagmi is not claimed.

## Protocol flow

1. A creator registers a project and milestone rules; contributors fund its escrow.
2. The creator submits evidence with a hash and URI.
3. A proposed reviewer accepts the attempt-specific review, locking collateral.
4. A decision or an eligible timeout advances settlement. Acceptance does not extend the recorded review deadline; timeout requires chain time strictly greater than that deadline.
5. Settlement updates distinct liabilities. A first rejection can permit a bounded retry; terminal failure can make refunds available. Credits use separate pull-payment paths.

## Security and trust boundaries

Source and tests cover authorization, reentrancy protection, accounting conservation, separate principal/reward/compensation ledgers, duplicate-settlement prevention and deadline boundaries. Evidence still depends on off-chain availability and human review; staking does not remove collusion or Sybil risk. An external security audit is not claimed.

Read the [security model](./docs/SECURITY_MODEL.vi.md), [Phase 3 security review](./docs/PHASE3_CORE_SECURITY_REVIEW.vi.md) and [contract workspace](./contracts/README.md). Older documents describe their dated scope.

## Local development

Prerequisites: Bun for frontend tooling; Foundry for contracts. These commands run local development/checks and do not broadcast transactions.

```bash
cd frontend
bun install --frozen-lockfile
bun run dev
```

Default URL: `http://localhost:3000`; Vite may choose another port when occupied. Follow [frontend configuration](./frontend/README.md) for Demo, Sepolia and Anvil behavior. Never put privileged secrets in frontend configuration.

```bash
# From frontend/
bun run lint          # TypeScript check; not a separate ESLint suite
bun run test          # Frontend tests
bun run test:indexer  # Indexer tests
bun run build

# From contracts/
forge build
forge test
```

[CI configuration](./.github/workflows/ci.yml) runs frontend checks and Foundry tests. Dated test results are in the [2026-10-11 preparation report](./docs/PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md); counts are not presented as evergreen claims. Remote CI success does not certify the dirty local worktree.

## Demo and evidence

- [Hosted frontend](https://trustlaunch.pages.dev): HTTP reachability verified on 2026-10-11; no wallet action performed during this documentation review.
- [Phase 2 closure](./docs/PHASE2_FINAL_SUMMARY_2026-10-05.vi.md): historical acceptance summary.
- [Attempt #2 acceptance](./docs/PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_2026-10-11.md): receipt, collateral and immutable-deadline verification.
- [Waiting-window preparation](./docs/PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md): current documented boundary and remaining live gate.

## Repository map

```text
contracts/              Solidity, Foundry tests and deployment tooling
frontend/src/           React, wallet/chain integration and indexer code
frontend/scripts/       Local checks, indexing and verification tools
frontend/public/        Static assets and historical snapshots
docs/                   Design, engineering notes and dated evidence
.github/workflows/      CI
```

[Documentation index](./docs/README.md) separates the overview, engineering material and historical evidence. Reports and receipts remain unchanged. Challenge/reputation and other roadmap work are not presented as completed features.
