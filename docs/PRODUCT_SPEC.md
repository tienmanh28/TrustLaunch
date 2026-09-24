# TrustLaunch Product Specification

**Product:** TrustLaunch — Verifiable Milestone Funding & Research Launchpad
**Document status:** Architecture proposal for review
**Implementation status:** Frontend Demo Mode, Sepolia-deployed Phase 1 sample escrow without browser acceptance, and local Phase 2 registry/factory

## 1. Product Overview

TrustLaunch is a proposed platform for funding software, research, open-source, and early-stage projects through explicit milestones. Instead of transferring an entire funding amount to a project creator up front, the protocol is intended to hold contributed assets in escrow and release them only after the corresponding milestone has passed an agreed verification process.

The current repository contains a React Demo Mode, a separate locally implemented Sepolia Mode, Sepolia-deployed sample `MockUSDC` and `MilestoneEscrow`, and a locally tested `ProjectRegistry` factory. Demo Mode still simulates projects and financial actions. Sepolia Mode has wallet and contract integration code but no live browser verification. The registry is not yet connected to the frontend, backend, or indexer.

### Why milestone funding?

Milestone funding reduces the size and duration of the trust commitment made by contributors. It gives creators a clear delivery schedule, contributors observable decision points, and reviewers a bounded object to evaluate. It does not guarantee that a project is valuable or that evidence is truthful; it makes commitments, decisions, and fund movements easier to audit.

### Why use a blockchain?

On-chain execution is useful where parties should not be able to unilaterally rewrite shared financial state:

- custody and accounting of contributed assets;
- authorization of releases and refunds;
- milestone state transitions that affect funds;
- contribution and claim records;
- evidence hashes and signer identity;
- reviewer stake locks and slashing, if introduced later;
- protocol-level configuration that governance legitimately controls.

A normal database is preferable for data that is large, mutable, private, inexpensive to recompute, or does not determine custody:

- project descriptions, images, drafts, search, and recommendations;
- evidence files and rich review reports;
- notifications, analytics, moderation notes, and support data;
- cached/indexed views of contract events;
- private personal information and compliance records.

The chain should store commitments and settlement-critical state, not entire documents.

## 2. Problem Statement

TrustLaunch explores five related problems:

1. **Up-front funding risk.** Contributors may lose leverage after all funds are released.
2. **Progress verification.** A status update is easy to publish but difficult to authenticate or connect to the original commitment.
3. **Opaque decision history.** Contributors may not know who reviewed a milestone, what was decided, or when funds moved.
4. **Reviewer accountability.** Reviewers may be inactive, careless, conflicted, or collusive.
5. **Disputes.** Honest participants can disagree about whether a subjective deliverable meets its acceptance criteria.

Blockchain can make signatures, state transitions, and accounting tamper-evident. It cannot determine whether research is scientifically correct, software is high quality, an image is genuine, or reviewers are honest humans. TrustLaunch therefore combines deterministic contract rules with explicit human judgment and documented trust assumptions.

## 3. Target Users and Actors

### Project Creator / Research Team

- **Goal:** raise funds and receive them as verifiable work is delivered.
- **Permissions:** create a project, define milestones before funding, submit evidence, request review, and receive approved releases.
- **Incentives:** access funding, establish a transparent delivery record, and build reputation.
- **Risks:** rejected work, delayed reviews, public failure history, and inability to change funded commitments unilaterally.

### Contributor / Funder

- **Goal:** support a project without surrendering all control over unreleased funds.
- **Permissions:** contribute, inspect commitments and evidence, participate in eligible decisions, and claim refunds when contract rules allow.
- **Incentives:** fund useful work and receive any explicitly promised non-guaranteed benefits.
- **Risks:** contract bugs, dishonest or incompetent reviewers, misleading evidence, market risk, and project failure.

### Reviewer / Curator (planned)

- **Goal:** evaluate milestone evidence and earn bounded rewards for accountable participation.
- **Permissions:** become eligible through stake/reputation rules, submit reviews, and claim rewards after resolution.
- **Incentives:** review fees, reputation, and credentials.
- **Risks:** locked capital, slashing under clearly provable rules, conflicts of interest, and challenge costs.

Reviewer staking is application-level staking. It is not Ethereum validator staking and does not secure Ethereum consensus.

### Challenger (planned)

- **Goal:** contest a review or milestone result with a specific reason and bond.
- **Permissions:** open a challenge during a defined window and submit counter-evidence.
- **Incentives:** correct erroneous or malicious decisions and possibly recover a challenge reward.
- **Risks:** losing the challenge bond or enabling griefing if challenge rules are weak.

### Governance Participant (later phase)

- **Goal:** manage narrowly scoped protocol parameters and treasury decisions.
- **Permissions:** propose and vote on permitted configuration changes.
- **Risks:** voter apathy, plutocracy, capture, malicious proposals, and slow emergency response.

### Protocol Administrator (possible later role)

- **Goal:** perform minimal emergency and operational duties if a later phase introduces administration.
- **Permissions:** only explicitly documented actions, ideally pause-only rather than arbitrary custody or release.
- **Trust assumption:** Phase 1 escrow and the local Phase 2 registry have no administrator. Any later admin key would require a documented trust boundary and must never be able to seize contributor escrow or fabricate milestone approval.

## 4. User Stories

- As a creator, I want to define measurable milestone acceptance criteria before funding starts.
- As a creator, I want to submit an evidence URI and content hash so later viewers can detect changed content.
- As a contributor, I want funds released only through valid milestone transitions.
- As a contributor, I want to see deposited, released, and refundable amounts from contract state.
- As a contributor, I want to claim my refund without relying on the creator to send it.
- As a reviewer, I want to lock stake once and use it to become eligible for bounded review assignments.
- As a reviewer, I want principal and rewards accounted for separately.
- As a challenger, I want a time-bounded way to contest an approval using counter-evidence.
- As an indexer, I want stable events for every financial and milestone transition.
- As a portfolio reviewer, I want the UI to distinguish simulated operations from real on-chain transactions.

## 5. Core Modules and Current Status

Status reflects the source code as of this document, not product intention.

| Module | Purpose | Status | Current evidence |
|---|---|---|---|
| Project discovery/detail | Browse project and milestone data | **Implemented as demo UI** | React routes, cards, filters, detail tabs |
| Project creation | Collect project and milestone inputs | **Demo UI; registry local only** | Multi-step browser form; `ProjectRegistry` factory and tests are not frontend-integrated |
| Wallet | Identify an account and network | **Demo mock; Sepolia code local** | `WalletContext` simulation and separate EIP-1193 flow |
| Funding | Contribute assets to a project | **Demo simulation; Sepolia code local** | Browser arithmetic in Demo Mode; viem contract flow in Sepolia Mode |
| Escrow | Hold and account for contributed funds | **Sample deployed on Sepolia; browser unverified** | Foundry-tested contract, successful deployment receipt and on-chain reads |
| Milestones | Represent delivery stages | **Sample escrow deployed; Demo UI simulated** | Enforced escrow state machine; no browser acceptance yet |
| Evidence submission | Attach proof to a milestone | **Demo simulation; Sepolia code local** | Browser Demo Mode and separate evidence hash/URI transaction flow |
| Review/voting | Decide milestone result | **Designated reviewer local; Demo voting simulated** | Contract permission checks and separate Sepolia actions |
| Fund release/refund | Settle escrow | **Contract deployed; browser flows unverified** | Pull-payment contract tests and Sepolia action code |
| Activity/indexing | Show protocol event history | **Sepolia event reads local; indexer planned** | Bounded RPC event pages; no database projection |
| Multi-project registry | Discover canonical escrow projects | **Implemented locally; not deployed** | `ProjectRegistry` factory, deterministic IDs, and Foundry tests |
| Reviewer staking | Accountable reviewer eligibility | **Planned** | No implementation found |
| Challenge/dispute | Contest a result | **Planned** | No implementation found |
| Reputation | Record reviewer/creator history | **Planned** | No implementation found |
| Governance | Control protocol parameters | **Planned** | No implementation found |
| Vesting | Time-based token release | **Planned** | Mentioned in UI roadmap only |
| NFT credentials | Represent achievements/access | **Planned** | Mentioned in UI roadmap only |
| Digital signatures | Authenticate structured evidence/reviews | **Planned** | No signing or verification code found |
| PoW/PoS education tools | Explain consensus concepts | **Planned, non-core** | No implementation found |

## 6. Demo Scope

### Core demo — must demonstrate

The smallest credible portfolio demo should include:

1. A small Solidity escrow on a public EVM testnet.
2. Creator-defined milestones whose financial terms cannot be changed after funding begins.
3. Wallet connection and explicit chain switching.
4. Real contribution, evidence-hash submission, milestone decision, release, and refund transactions.
5. Contract event-driven activity history.
6. Clear pending, confirmed, reverted, disconnected, and wrong-network states.
7. Foundry unit, revert, fuzz, and invariant tests for escrow accounting.
8. A visible **Demo Mode** for the existing simulations, separate from **On-chain Mode**.

Phase 1 may use a creator plus a simple contributor approval rule. It should not require a token, NFT, DAO, or staking system.

### Nice-to-have after the core

- IPFS-backed evidence files with on-chain content hashes;
- EIP-712 signed off-chain review statements;
- reviewer registry and fixed review fees;
- challenge window and bonded challenges;
- reviewer staking and reputation;
- a simple vesting schedule for project tokens.

### Future production work

- independent security audit and formal threat modeling;
- reliable indexing, monitoring, and incident response;
- multisig/timelock administration;
- compliance and legal analysis for fundraising/token issuance;
- privacy and content moderation processes;
- scalable identity/Sybil resistance;
- production custody, stablecoin, oracle, and upgrade policies.

## 7. Commercial Model

These are business options, not committed protocol parameters.

### Protocol fee on released funds

A small fee charged only when a milestone succeeds aligns revenue with delivered work. It is transparent but reduces creator proceeds and creates governance pressure around the fee rate.

### Project creation bond or fee

A refundable bond can deter spam; a non-refundable fee creates revenue but may exclude small student or research projects. The demo should prefer a refundable anti-spam bond only if spam resistance is being demonstrated.

### Milestone review fee

Projects can fund a bounded reviewer reward pool per milestone. This directly identifies the reward source and avoids uncontrolled token inflation. It increases fundraising requirements and needs rules for unused rewards.

### Premium off-chain services

Hosted evidence storage, analytics, project verification, notifications, and white-label dashboards can be sold without placing additional complexity in smart contracts.

### Treasury allocation

A documented share of protocol fees may fund maintenance, grants, and reviewer incentives. Treasury control introduces governance and centralization risks and should not be required in Phase 1.

No revenue projection or token allocation is assumed. The initial demo should optimize for technical credibility, not artificial token economics.

## 8. Product Principles

1. Every feature must strengthen milestone funding, verification, or accountable settlement.
2. Financial authority belongs in small, testable contracts.
3. Large content and product UX remain off-chain.
4. Human judgment is labeled as judgment, not cryptographic truth.
5. Mock and on-chain modes must never be visually ambiguous.
6. Principal, rewards, protocol fees, and refundable balances must be independently accountable.
7. Advanced mechanisms are added only after the core escrow invariants are tested.

## 9. Open Product Decisions Beyond Phase 1

- Which evidence storage provider and retention policy will the demo use?
- Should a later phase replace the designated reviewer with contributor voting, a reviewer set, or a challenge process?
- How should reviewer selection, reputation, replacement, and incentives work after Phase 1?
- Which production-grade assets may a future non-demo release support?
- Should a later phase introduce narrowly scoped emergency controls, and if so, which actions may they pause?

These decisions do not block the approved Phase 1 contract and remain future design work.

## 10. Phase 1 Decisions — Approved

The first contract follows these deliberately narrow rules:

- One non-upgradeable escrow contract represents one project.
- The creator and designated reviewer are distinct immutable addresses.
- The funding asset is a six-decimal `MockUSDC` used only for tests and demonstrations.
- Funding is all-or-nothing and capped at an immutable `fundingGoal`.
- Anyone may activate the project as soon as the goal is exactly met. If the deadline passes below the goal, anyone may move the project to `Refundable`.
- Contributions cannot be withdrawn while funding remains open. This trade-off makes the goal reliable but requires contributors to accept the funding deadline before depositing.
- Milestones are sequential. Allocations, evidence criteria hashes, and submission deadlines are fixed at deployment; allocations sum exactly to the funding goal.
- The creator submits an evidence hash and bounded URI. The hash proves content integrity, not truth or quality.
- Only the designated reviewer may approve or reject submitted evidence. Reviewer decisions are a Phase 1 trust assumption.
- Reviewer silence after the review period counts as a rejection and can be processed permissionlessly.
- After the first rejection or review timeout, the creator has one bounded retry period. A second rejection/timeout, missed initial submission deadline, or missed retry deadline causes terminal project failure.
- Terminal failure makes only the never-released portion refundable. Milestone allocations already credited to the creator cannot be refunded again.
- Refunds are proportional to original contributions. Claims consume a decreasing `remainingRefundPool` and `remainingRefundPrincipal`; the final claimant receives any integer-division dust, so the funding asset is not stranded by rounding.
- Creator releases and contributor refunds use pull payments. There is no administrator, protocol fee, pause, arbitrary rescue, or escrow withdrawal privilege in Phase 1.

The reviewer can approve misleading evidence and can delay progress until the timeout. The reviewer cannot contribute as an authority to withdraw escrow and cannot bypass the release state machine. Staking, challenges, and reviewer replacement remain later-phase work.
