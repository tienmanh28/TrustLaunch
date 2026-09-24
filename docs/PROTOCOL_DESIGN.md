# TrustLaunch Protocol Design

**Status:** Phase 1 core and Phase 2 registry/factory implemented and tested locally; remaining architecture is proposed
**Audience:** Solidity, frontend, indexing, and security contributors

## 1. Protocol Overview

TrustLaunch is designed around a small milestone escrow core. Contributors deposit an approved asset, a creator submits a content commitment for completed work, an authorized decision mechanism resolves the milestone, and the contract either releases the milestone allocation or makes remaining funds refundable under explicit rules.

The current repository contains a browser-based Demo Mode, a separate locally implemented Sepolia wallet/escrow frontend, a Phase 1 sample escrow deployed and receipt-verified on Sepolia, and a locally tested Phase 2 registry/factory. The on-chain frontend flow has not yet been verified in a browser. Later components in this document remain proposed.

```mermaid
flowchart LR
    U[Wallets] --> F[React frontend]
    F --> RPC[EVM JSON-RPC]
    F --> API[Optional application API]
    F --> IDX[Event indexer]
    F --> STORE[Evidence storage]
    RPC --> C[Smart contracts]
    C --> CHAIN[EVM blockchain]
    C -- events --> IDX
    STORE -- URI + content --> F
    C -- hash + URI commitment --> F
    API --> DB[(Application database)]
```

### Frontend

- Builds unsigned call data and requests signatures through an EIP-1193 wallet.
- Reads authoritative financial state from contracts.
- Reads searchable projections from an indexer and verifies critical values against RPC when appropriate.
- Uploads evidence off-chain, computes its hash locally, and submits only the commitment needed for verification.
- Clearly labels simulated and testnet modes.

### Backend and off-chain services

Optional services may provide metadata, moderation, notification, upload authorization, and rate limiting. They must not have authority to approve milestones, release escrow, alter contributions, or fabricate contract events.

### Database and indexing

An indexer derives query-friendly views from immutable contract events. A database may cache projects, activities, and search fields. It is rebuildable and non-authoritative for custody.

### Evidence storage

Evidence content remains off-chain due to size, privacy, cost, and availability requirements. The proposed demo may use IPFS or conventional object storage. The contract stores a content hash and URI commitment; storage choice does not make evidence truthful or permanently available.

### Smart contracts

Contracts own settlement-critical state and enforce state transitions, permissions, deadlines, and accounting. Phase 1 uses the smallest possible escrow surface. Later contracts must be introduced only when their independent responsibility is needed.

## 2. Current Repository Assessment

| Area | Classification |
|---|---|
| React/Vite/Tailwind application | Implemented |
| Home, explore, detail, create, dashboards, activity, 404 | Implemented as demo UI |
| Project/milestone TypeScript models | Partial |
| Wallet, balances, network switching | Demo Mode simulated; Sepolia Mode integration implemented locally |
| Contribution, approval, receipts | Demo Mode simulated; Sepolia Mode integration implemented locally |
| Milestone evidence, review, release, termination, refund | Demo Mode simulated; escrow and Sepolia Mode integration implemented locally |
| Phase 1 contract source and local build ABI | Implemented locally |
| Phase 2 `ProjectRegistry` factory and tests | Implemented locally; not deployed or frontend-integrated |
| EIP-1193 and viem integration | Implemented locally; no Sepolia browser smoke test |
| Foundry unit/fuzz/invariant tests | Implemented locally |
| Deployment scripts | Implemented and Anvil verified; Phase 1 sample addresses and receipt-derived manifest on Sepolia |
| Backend, API, database, indexer | Not Found |
| Staking, challenge, vesting, governance, NFTs, signatures | Planned/Not Found |

## 3. Contract Boundaries

### 3.1 Phase 1: `MilestoneEscrow`

The first implementation should be one small, non-upgradeable contract per project. A factory is optional until deploying more than one project materially improves the demo.

**Responsibility**

- accept one configured ERC-20 funding asset;
- account for contributions;
- store immutable milestone allocations and acceptance criteria hashes;
- accept evidence commitments from the creator;
- resolve milestones using one deliberately simple Phase 1 decision rule;
- release approved allocations using pull-based creator withdrawal;
- expose pro-rata refunds after cancellation/terminal failure;
- emit complete settlement events.

**State owned**

- creator, asset, funding deadline, and project state;
- total deposited, allocated, released, and refunded;
- contribution and claimed-refund balances per contributor;
- milestone allocation, deadline, evidence commitment, and state;
- pending creator withdrawal and refundable pool.

**Important functions (proposed)**

```solidity
contribute(uint256 amount)
submitEvidence(uint256 milestoneId, bytes32 evidenceHash, string calldata evidenceURI)
approveMilestone(uint256 milestoneId)
rejectMilestone(uint256 milestoneId)
finalizeMilestone(uint256 milestoneId)
withdrawReleasedFunds()
cancelProject()
claimRefund()
```

Function names are proposals, not an ABI commitment.

**Permissions**

- creator: submit evidence and receive approved withdrawals;
- contributor/decision authority: approve or reject according to the selected Phase 1 rule;
- contributor: claim only their own refund;
- admin: at most pause new risk-increasing actions; no arbitrary release or seizure.

**External interactions**

- ERC-20 `transferFrom` on contribution;
- ERC-20 `transfer` on pull withdrawals and refunds.

Use safe token transfer helpers, checks-effects-interactions, reentrancy protection where external token calls cross mutable accounting, and explicit handling or rejection of fee-on-transfer/rebasing tokens. Phase 1 should support one plain mock stablecoin only.

#### Approved Phase 1 rules

- Funding is all-or-nothing and cannot exceed `fundingGoal`.
- Activation is permissionless once actual received funding equals the goal.
- Funding below the goal becomes refundable permissionlessly after `fundingDeadline`.
- Milestones execute sequentially; immutable allocations sum to the funding goal.
- The creator has an absolute first-submission deadline for each milestone.
- A submission opens a fixed reviewer response period.
- First rejection or reviewer timeout opens one fixed retry period. Only one resubmission is allowed.
- Second rejection/timeout or creator deadline failure terminates the project and makes all never-credited funds refundable.
- Approved milestone finalization credits (reserves) its allocation for the creator before external transfers. This credit is excluded from every later refund calculation even if the creator has not withdrawn it yet.
- Permissionless timeout and finalization functions ensure creator/reviewer silence cannot lock funds.

#### Accounting model

The contract tracks actual received funding rather than the requested transfer amount:

```text
totalContributed
= totalReleaseCredited + refundablePool       (after terminal outcome)

token balance
= creatorWithdrawable + remainingRefundPool  (during refund claims/withdrawals)

totalContributed
= totalCreatorWithdrawn + totalRefunded + contract token balance
```

The equalities assume the supported non-rebasing, no-fee-on-outgoing-transfer Mock USDC and no unsolicited token transfers. The contract measures balance before and after every contribution, rejects zero receipt, and enforces a `uint128` funding-goal bound so proportional refund multiplication cannot overflow.

When a terminal failure occurs:

```text
refundPool = totalContributed - totalReleaseCredited
remainingRefundPrincipal = totalContributed
```

Each original contributor claims against the remaining pool and principal. The last claimant receives the remaining dust. A release-credit is therefore never present in the refund pool, regardless of whether the creator has already withdrawn it.

### 3.2 `ProjectRegistry` — Phase 2 core implemented locally

**Responsibility:** deploy independent `MilestoneEscrow` instances and expose canonical project discovery.
**State:** creator-and-slug project ID to escrow, ordered project IDs, escrow-to-project lookup, immutable metadata hash and URI.
**Functions:** `createProject`, `projectIdFor`, `projectCount`, `projectIdAt`, `getProject`, `projectIdByEscrow`.
**Permissions:** creation is permissionless for a caller's own ID; there is no registry administrator and no custody authority.
**External interactions:** deploys a new `MilestoneEscrow` with the registry's immutable funding token.

See [Phase 2 registry design](./PHASE2_REGISTRY_DESIGN.md) for exact slug rules, metadata policy, and indexing work still required.

### 3.3 `ReviewerStaking` — Phase 3 proposal

**Responsibility:** maintain reviewer principal, locks, rewards, withdrawal delays, and objective slashing decisions supplied by the dispute mechanism.
**State:** available principal, locked principal per review, accrued rewards, unlock requests.
**Functions:** `stake`, `lockForReview`, `resolveReviewLock`, `requestUnstake`, `withdrawPrincipal`, `claimRewards`.
**Permissions:** reviewers manage their stake; only an authorized review coordinator/dispute resolver changes locks or applies bounded slashing.
**External interactions:** staking/reward ERC-20 and a review coordinator.

Principal and reward accounting must never be combined. A reward liability cannot be paid from reviewer principal unless that principal was explicitly slashed.

### 3.4 `ReviewCoordinator` — Phase 3/4 proposal

**Responsibility:** register review rounds, enforce eligibility/deadlines, collect decisions, and expose a result to escrow.
**State:** assignment, review commitments, revealed decisions if commit-reveal is used, quorum, result.
**Functions:** open round, submit review, finalize, challenge/resolve in Phase 4.
**Permissions:** escrow opens rounds; eligible reviewers submit once; resolver finalizes.
**External interactions:** staking eligibility and escrow callback or escrow pull-read.

This boundary prevents escrow custody logic from becoming a reviewer marketplace.

### 3.5 `VestingVault` — Phase 5 proposal

**Responsibility:** release a known token allocation to a beneficiary over time.
**State:** beneficiary, token, start, cliff, duration, total allocation, released amount.
**Functions:** `releasable`, `release`.
**Permissions:** release may be permissionless if payment always goes to the immutable beneficiary.
**External interactions:** ERC-20 transfer only.

Vesting is for a real project-token allocation use case and is not required for escrow funding.

### 3.6 `CredentialNFT` — Phase 6 proposal

**Responsibility:** represent a narrowly defined achievement or access right only if attestations alone are insufficient.
**State:** credential type, issuer, recipient, metadata commitment, revocation state.
**Functions:** issue, revoke; transfer disabled for reputation credentials.
**Permissions:** approved issuers or protocol resolution logic.
**External interactions:** optional attestation reference.

### Governance

No standalone governance contract is needed through the core demo. Later governance should control protocol-wide parameters, treasury, and role management—not individual project milestone outcomes unless a formal dispute explicitly escalates there.

## 4. State Machines

### 4.1 Project state

```mermaid
stateDiagram-v2
    [*] --> Funding
    Funding --> Active: exact goal reached; anyone activates
    Funding --> Refundable: deadline passes below goal; anyone triggers
    Active --> Completed: all milestone allocations finalized
    Active --> Refundable: terminal milestone failure
```

In Phase 1, contributions are capped at the immutable goal. Anyone may activate once that exact goal is reached; if the funding deadline passes below it, anyone may instead trigger `Refundable`. `Completed` and `Refundable` are mutually exclusive terminal settlement modes. There is no claim-expiry window: valid pull-payment rights remain recorded until claimed.

### 4.2 Milestone state

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> InProgress: previous milestone finalized or first milestone activated
    InProgress --> Submitted: creator submits evidence commitment
    Submitted --> Approved: valid decision approves
    Submitted --> Rejected: valid decision rejects
    Rejected --> InProgress: retry allowed and attempt limit not reached
    Rejected --> Failed: retry limit/deadline reached
    Approved --> Released: allocation credited for creator withdrawal
    Failed --> [*]
    Released --> [*]
```

The challenge phase is intentionally absent from the first contract. When introduced, `Approved -> ChallengeWindow -> Finalized` replaces immediate release.

### Transition rules

| Transition | Actor | Preconditions |
|---|---|---|
| Pending → InProgress | Contract/finalizer | Project active; earlier milestone settled |
| InProgress → Submitted | Creator | Before submission deadline; nonzero evidence hash |
| Submitted → Approved/Rejected | Decision authority | Valid eligibility; one decision per identity; review window rules met |
| Rejected → InProgress | Creator/contract | Retry enabled; attempts and deadline remain |
| Rejected → Failed | Anyone finalizing | Retry/deadline rule exhausted |
| Approved → Released | Anyone finalizing | Not already finalized; sufficient allocated escrow |

All other transitions revert with custom errors. A UI button is never an authorization boundary.

## 5. Roles and Permission Matrix

| Action | Creator | Contributor | Reviewer | Challenger | Governance/Admin |
|---|---:|---:|---:|---:|---:|
| Create project | Yes | Yes if also creator | Yes if also creator | Yes if also creator | No special right |
| Contribute | Yes | Yes | Yes | Yes | Yes as ordinary account |
| Change funded milestone terms | No | No | No | No | No |
| Submit evidence | Yes | No | No | No | No |
| Review milestone | No by default | Phase-dependent | Eligible only | No | No |
| Challenge result | If eligible | Planned | Planned | Planned | No special right |
| Finalize deterministic result | Permissionless | Permissionless | Permissionless | Permissionless | Permissionless |
| Withdraw creator release | Yes, to creator | No | No | No | No |
| Claim own refund | If contributor | Yes | If contributor | If contributor | If contributor |
| Pause exposed actions | No | No | No | No | Limited emergency role |
| Seize/reassign escrow | No | No | No | No | No |

The emergency role should be a multisig in any public deployment. A pause should freeze new contributions/submissions where necessary without preventing already-safe withdrawals unless the exact vulnerability affects withdrawal accounting.

## 6. Proposed Events

| Event | Indexed/useful data | Indexer/frontend use |
|---|---|---|
| `ProjectInitialized` | project, creator, asset | Canonical project discovery |
| `ContributionReceived` | contributor, amount | Portfolio and funding totals |
| `ProjectActivated` | timestamp, funded amount | Project lifecycle |
| `EvidenceSubmitted` | milestone ID, hash, URI commitment | Evidence history/integrity view |
| `MilestoneDecisionRecorded` | milestone ID, actor/round, decision | Decision audit trail |
| `MilestoneFinalized` | milestone ID, outcome, allocation | Settlement state |
| `ReleaseCredited` | creator, milestone ID, amount | Pending creator withdrawal |
| `CreatorWithdrawal` | creator, amount | Financial activity |
| `ProjectMadeRefundable` | reason code, refund pool | Enable refund UI |
| `RefundClaimed` | contributor, amount | Portfolio/accounting |
| `ReviewerStakeDeposited` | reviewer, amount | Staking position |
| `ReviewerStakeLocked` | reviewer, review ID, amount | Locked principal |
| `ReviewerSlashed` | reviewer, review ID, amount, reason | Accountability/reputation |
| `ReviewerRewardCredited` | reviewer, review ID, amount, source | Reward accounting |
| `ChallengeOpened/Resolved` | challenge ID, milestone, outcome | Dispute UI |

Events must not contain sensitive evidence. Event schemas should be stable enough for indexer replays and include identifiers needed to correlate contract instances.

## 7. Protocol Invariants

These statements should become Foundry invariant/fuzz properties.

1. For a project asset, `contractBalance + totalReleased + totalRefunded` must be at least total net tokens received, with exact equality for the supported non-rebasing, no-fee token model and no accidental transfers.
2. `totalReleased` must never exceed the sum of allocations of milestones in `Released` state.
3. A milestone allocation must be credited for release at most once.
4. A milestone in a terminal state cannot return to a non-terminal state.
5. The sum of milestone allocations must not exceed the maximum fundable escrow amount.
6. A creator withdrawal must not exceed their credited, unwithdrawn release balance.
7. A contributor's cumulative refund claims must not exceed their computed entitlement.
8. Total refund claims must not exceed the refund pool.
9. A wallet cannot submit more than one effective decision in the same review round; if changing a decision is allowed, the old weight must be removed before the new weight is added.
10. An unauthorized account cannot submit creator evidence, credit releases, alter milestone terms, or withdraw creator funds.
11. Reviewer locked principal plus withdrawable principal must never exceed deposited principal minus finalized slashing.
12. Slashing for a review must not exceed that review's locked stake.
13. Reward claims must not exceed funded reward liabilities; principal is not a fallback reward source.
14. The same EIP-712 authorization cannot be consumed twice and cannot be replayed across chain IDs, verifying contracts, projects, rounds, or deadlines.
15. Finalization must either complete all accounting changes or revert; no partial settlement state may remain.

## 8. Reviewer / Curator Staking Design

### Economic model

If a reviewer deposits 100 tokens, the protocol records 100 principal. If 60 is locked for an active review, at most 40 is available to begin unstaking. If the reviewer earns 10 and loses no stake, balances are 100 principal and 10 reward—not an undifferentiated balance of 110.

### Reward sources

Preferred sources, in order:

1. an explicit milestone review fee funded by the project;
2. a pre-funded reviewer reward pool;
3. a documented share of protocol fees;
4. finalized slashed stake, only under transparent allocation rules.

Unbounded minting is not proposed. Token emissions, if ever introduced, require a separate capped schedule and dilution analysis.

### Threats and mitigations

- **Sybil:** stake threshold raises cost but does not prove unique humans; assignments, attestations, rate limits, and reputation may supplement it.
- **Collusion:** diverse reviewer selection, conflict disclosure, challenges, and delayed settlement reduce but do not eliminate it.
- **Whale dominance:** cap per-review effective weight or use equal-weight randomly selected reviewers; avoid blindly equating token wealth with expertise.
- **Inactivity:** deadline, replacement reviewer, missed-participation reputation penalty; slash only if inactivity rules are objective and accepted up front.
- **Griefing:** bound lock duration and challenge windows; never permit indefinite stake locks.
- **Subjective slashing:** avoid it in early phases. Slash only for objectively provable faults such as duplicate/replayed commitments unless a legitimate dispute process exists.

## 9. Governance Design

Governance is a later-phase tool. It may eventually control:

- minimum reviewer stake and lock periods;
- bounded fee parameters;
- supported contract implementations/assets;
- reviewer reward policy;
- treasury spending;
- appointment/removal of emergency roles through a timelock.

Governance should not rewrite project contributions, fabricate evidence, or release individual escrow funds. Phase 1 uses immutable constructor parameters and has no governance or emergency role.

Governance attacks include borrowed voting power, low-turnout capture, malicious upgrades, and rushed proposals. Mitigations may include voting snapshots, quorum, proposal thresholds, timelocks, and multisig emergency cancellation, but only after governance is actually designed and tested.

## 10. Tokenomics — Design Proposal / TBD

A protocol token is not required for Phase 1 or Phase 2. A later token is justified only if it coordinates scarce reviewer capacity, supplies slashable principal, or governs shared protocol resources.

Potential utilities:

- reviewer staking principal;
- challenge bonds;
- governance voting;
- funded reviewer rewards where a project chooses the token.

Open decisions include supply, issuance, treasury, accepted staking asset, reward funding, and vesting. No allocation percentages are specified. If stable-value security is more important than protocol-token demand, reviewer fees and bonds may use the funding asset instead.

## 11. Evidence and Digital Signatures

Four concepts must remain distinct:

1. **Evidence content:** report, source archive, dataset, video, or result.
2. **Evidence hash:** deterministic digest used to detect content changes.
3. **Digital signature:** proof that a key authorized a particular message.
4. **On-chain record:** timestamped contract data and transaction history.

Proposed flow:

```text
canonicalize/upload evidence
→ compute content hash
→ construct project- and milestone-bound message
→ sign EIP-712 typed data where off-chain signing is useful
→ verify signer, nonce, chainId, verifyingContract, and deadline
→ store/emit the minimum commitment needed
```

EIP-712 improves readable structured signing and domain separation. It does not make evidence true. Nonces, deadlines, chain ID, contract address, project ID, milestone ID, and action type prevent cross-context and signature replay.

## 12. NFT Credentials

Credentials are not required for the MVP. A later non-transferable credential may represent a finalized achievement such as completing a funded project or a reviewer record. Transferable NFTs are unsuitable for identity/reputation because the purchaser would acquire another person's signal.

Before implementing ERC-721, compare a contract-local record or attestation against an NFT. Use an NFT only if wallet discoverability, composability, or access control provides concrete value.

## 13. ERC-4337 / Account Abstraction

Account abstraction is a future UX layer, not part of Phase 1. Potential benefits include sponsored onboarding, batching approve-and-contribute, recovery policies, and bounded session keys for reviewers. It also introduces bundler/paymaster dependencies, sponsorship abuse, more contracts, and more failure states. It should be evaluated only after ordinary EOA flows are stable.

## 14. Failure Cases

| Failure | Effect / affected parties | Recovery or mitigation | Remaining trust |
|---|---|---|---|
| Creator disappears | Funds stall; contributors affected | Creator deadline leads to refundable state | Reliable time/finalization calls |
| Reviewer disappears | Review cannot reach threshold | Deadline, replacement, reduced threshold only if predefined | Reviewer availability |
| No reviewer participates | Milestone stalls | Fall back to contributor vote or refund, chosen before funding | Decision mechanism adequacy |
| Reviewers disagree | No clear result | Deterministic threshold, challenge, or rejection | Quality of threshold design |
| Reviewers collude | Bad evidence may pass | Stake, reputation, selection diversity, challenge window | Human honesty not eliminated |
| Double refund claim | Escrow loss attempt | Effects before transfer; claimed accounting; invariant tests | Contract correctness |
| Evidence URL disappears | Review impossible | Redundant storage and content hash; deadline policy | Storage availability |
| Hash matches misleading evidence | False work may pass | Human review/challenge; hash proves integrity only | Reviewer competence |
| Contract paused | Some actions unavailable | Scope pause narrowly; preserve safe exits | Emergency key holder |
| Reward pool empty | Reviewer unpaid | Pre-fund liabilities; prevent new rounds without budget | Reward asset solvency |
| Sybil reviewers | Fake diversity | Stake, assignment, attestations, caps | Unique-human identity remains hard |
| Whale splits wallets | Weight caps bypassed | Aggregate identity/reputation where possible; selection rules | Identity assumptions |
| Governance attack | Parameters/treasury compromised | Timelock, quorum, multisig guard, bounded powers | Governance participation |
| Finalization transaction fails | State remains pending | Permissionless retry; isolate pull payments | Liveness/RPC access |
| Malicious ERC-20 callback/behavior | Accounting/reentrancy risk | Supported token allowlist, safe transfers, CEI, guard | Token contract behavior |
| Front-running | Adversary observes pending action | Commit-reveal only where secrecy matters; bind parameters | Public mempool |
| Timestamp manipulation | Boundary action shifts slightly | Avoid tight windows; use `block.timestamp` with tolerance | Validator timestamp bounds |

## 15. Security Model

- Use pull payments for creator releases, refunds, and rewards to isolate failed transfers and reduce denial-of-service risk.
- Apply checks-effects-interactions and reentrancy protection to token-moving functions with shared accounting.
- Prefer immutable contracts for the educational core; upgradeability adds privileged upgrade and storage-layout risks.
- Use custom errors and explicit transition guards.
- Avoid loops over unbounded contributor/reviewer arrays in settlement functions.
- Snapshot decision weight when a round begins; do not read a manipulable current balance at finalization.
- Bind signatures to nonce, deadline, chain, contract, project, milestone, round, and action.
- Define emergency pause scope from actual threat scenarios rather than adding universal admin control.
- Treat the frontend and indexer as untrusted views; contracts enforce authorization and accounting.

## 16. Trust Assumptions

Blockchain can show that a transaction was included, a key signed a message, a hash was recorded, and contract code executed under consensus rules. It cannot establish scientific correctness, software quality, creator identity, evidence truthfulness, reviewer independence, or future commercial success.

Users still trust:

- the deployed bytecode and supported token contracts;
- wallet software and RPC availability;
- evidence storage availability;
- reviewers and dispute participants exercising competent judgment;
- any admin/multisig within its documented powers;
- indexer correctness for convenience views, unless independently verified;
- legal and off-chain enforcement where real-world claims are involved.

Staking, reputation, and challenges change incentives and create evidence of behavior. They reduce selected risks; they do not remove trust.
