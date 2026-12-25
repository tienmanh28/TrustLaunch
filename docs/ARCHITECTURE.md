# Architecture

How TrustLaunch is built: the contracts, the path the money takes, the life of a project, and the two web apps on top. It describes v2, the version the interface creates projects with. Differences in v1 are listed in [KNOWN_LIMITATIONS](./KNOWN_LIMITATIONS.md).

Testnet only, test tokens only, not audited.

## Contracts

```mermaid
flowchart TB
    Creator([Creator]) -->|createProject| Registry[ProjectRegistry]
    Registry -->|deploys one per project| Escrow[MilestoneEscrow]
    Creator -->|registerProject, proposeReview| Coordinator[ReviewCoordinator]
    Creator -->|activate, submitEvidence, withdraw| Escrow
    Backer([Backer]) -->|contribute, claimRefund| Escrow
    Reviewer([Reviewer]) -->|stake| Staking[ReviewerStaking]
    Reviewer -->|acceptReview, recordDecision| Coordinator
    Coordinator -->|approve or reject| Escrow
    Coordinator -->|lock, release or slash the bond| Staking
    Escrow -.->|asks: is this project registered?| Coordinator
    Credential[CredentialNFT] -.->|reads the final state| Escrow
    Token[(MockUSDC)] --- Escrow
    Token --- Staking
    Token --- Coordinator
```

| Contract | Job | Holds tokens? |
|---|---|---|
| `ProjectRegistry` | Creates one escrow per project and keeps the list. A project id is `keccak256(abi.encode(creator, keccak256(slug)))`. | No |
| `MilestoneEscrow` | The vault of one project: contributions, milestones, evidence hashes, releases and refunds. | Yes, that project's money |
| `ReviewCoordinator` | Registers a project for review, invites a reviewer, records the decision, pays the reward. | Yes, the review budgets |
| `ReviewerStaking` | Holds reviewer stakes, locks a bond during a review, slashes for silence. | Yes, the stakes |
| `CredentialNFT` | A badge that cannot be transferred. Anyone may call `issue`, and it always goes to the creator of a completed project. | No |
| `V2CoreDeployment` | Created the registry, coordinator and staking in one transaction. It has no role afterwards. | No |
| `MockUSDC` | Test token with 6 decimals and a faucet: 1,000 a day, 10,000 per wallet in total. | n/a |

None of these has an owner, an admin key, a pause switch, a proxy or an upgrade path. Addresses are in the [v2 manifest](../contracts/deployments/11155111/v2.json).

## Where the money goes

```mermaid
flowchart LR
    B([Backer wallet]) -->|contribute| V[(MilestoneEscrow)]
    V -->|milestone finalized: credit| W[Creator's withdrawable balance]
    W -->|withdrawReleasedFunds| C([Creator wallet])
    V -->|project refundable: unreleased money, pro rata| B
    C -->|review budget: 2 × milestones × 10| R[(ReviewCoordinator)]
    R -->|10 per decision, approve or reject| P([Reviewer wallet])
    R -->|unused budget, after the project closes| C
    P <-->|stake, withdraw after 48 h| S[(ReviewerStaking)]
    S -->|10 slashed for missing a deadline| C
```

Three pots, never mixed:

- **Project money** sits in the project's own escrow. It leaves in two ways only: released to the creator milestone by milestone, or refunded to backers. Money already released is not refundable.
- **Review budget** is paid by the creator when the project is registered. The reviewer earns the same 10 mUSDC for a rejection as for an approval.
- **Reviewer stake** is at least 100 mUSDC. 100 is locked for each open review, with at most four at once. Missing a decision deadline costs 10.

Every transfer out is a pull: the person entitled to the money calls the function. The escrow always satisfies:

```text
balance + withdrawn by the creator + refunded          = contributed
still withdrawable + withdrawn by the creator          = released
remaining refund pool + refunded                       = refund pool
```

Tokens sent straight to the contract, outside `contribute`, are not counted and cannot be recovered. The last backer to claim a refund receives the rounding remainder.

## Life of a project

```mermaid
stateDiagram-v2
    [*] --> Funding: createProject
    Funding --> Active: goal reached, activateProject
    Funding --> Refundable: goal missed at the deadline
    Funding --> Refundable: not started within 7 days after the funding deadline
    Active --> Active: milestone approved and finalized
    Active --> Completed: last milestone finalized
    Active --> Refundable: creator misses a deadline
    Active --> Refundable: second rejection or second review timeout
    Completed --> [*]
    Refundable --> [*]: backers claim refunds
```

One milestone goes through these states:

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> InProgress: project starts, or previous milestone finalized
    InProgress --> Submitted: creator submits evidence
    Submitted --> Approved: reviewer approves
    Submitted --> Rejected: first rejection or timeout
    Rejected --> Submitted: one retry within 48 h
    Submitted --> Failed: second rejection or timeout
    InProgress --> Failed: deadline missed
    Rejected --> Failed: retry window missed
    Approved --> Released: anyone calls finalizeMilestone
```

1. **Create.** The registry deploys an escrow with a fixed goal, funding deadline, milestones and terms. None of them can be changed later.
2. **Register for review.** The creator deposits the review budget. The escrow refuses contributions until this is done. The contracts also accept a plain wallet address as reviewer, chosen at creation. Such a project skips this step and has no review fee, invitation or stake; the steps below describe the usual case with `ReviewCoordinator`.
3. **Fund.** Backers contribute before the deadline, never above the goal.
4. **Start.** Anyone can activate a fully funded project. If nobody does so within 7 days after the funding deadline, the money becomes refundable.
5. **Submit evidence.** The creator submits a link and the hash of the file. The hash shows that the file has not changed. It does not show that the file is true.
6. **Review.** The review window is 48 hours from submission. The creator invites a reviewer, who has up to 24 hours to accept and can only accept while at least 24 hours of the window are left, so there is always a day to read the evidence. If nobody decides in time, anyone can process the timeout. A rejection or timeout gives the creator one retry, within 48 hours. A second one makes the project refundable.
7. **Finalize.** After an approval, anyone can finalize the milestone. That credits its amount to the creator and opens the next one.
8. **End.** The project is `Completed` or `Refundable`. Both are final.

Limits set in the contract: funding at most 90 days, last milestone at most 730 days after creation, review and retry windows at most 30 days, at least one day of spacing between milestones on top of both review rounds and the retry. The coordinator only accepts projects with 48-hour review and retry windows. So a silent person can delay the money but cannot lock it: with those windows and nobody calling late, every project reaches a final state within 736 days and 2 seconds of creation. The derivation is in the [v2 specification](./V2_SPEC.vi.md) (Vietnamese).

## Token vesting and governance sandbox

A separate set of contracts on Sepolia, used for learning. Nothing in the escrow depends on it.

| Contract | Job |
|---|---|
| `ProjectToken` | Fixed-supply ERC-20 with votes. No mint, burn, permit or admin. |
| `ProjectVestingVault` | Linear vesting with a cliff, funded once, not revocable. Anyone may trigger a claim, but only the fixed beneficiary is paid. |
| `ProtocolGovernor` | Voting only. It cannot execute anything. |
| `TimelockedProtocolGovernor` | Can make one bounded call, on `SandboxGovernanceConfig`, after a timelock. |
| `SandboxGovernanceConfig` | A single display setting between 1 and 100. No app reads it as a rule. |
| `SandboxGovernanceBootstrap` | Created the timelock, `SandboxGovernanceConfig` and `TimelockedProtocolGovernor` in one transaction and handed over the roles. |

## Two web apps from one codebase

| | Public website | Full DApp |
|---|---|---|
| Build | `bun run build` → `dist` | `bun run build:full` → `dist-full` |
| Where | [trustlaunch.pages.dev](https://trustlaunch.pages.dev/) | Your own machine only |
| Wallet | Asked for its address and network, after you press Connect | Signs and sends transactions |
| Routes | `frontend/src/app/ownerRoutes.tsx` | `frontend/src/app/fullRoutes.tsx` |

```mermaid
flowchart LR
    subgraph Browser
        UI[React pages] --> Model[Read models and next-step logic]
        Model --> Sim[Simulation of the contracts]
        Model --> Gateway[Transaction gateways]
    end
    Model -->|same block from two or more RPCs| RPC[(Public Sepolia RPCs)]
    UI -->|fetch, then compare the hash| IPFS[(IPFS gateways)]
    Gateway -->|Full DApp only| Wallet[MetaMask]
    Indexer[Local Bun + SQLite indexer] -.->|activity history, optional| Model
```

- **One decider for "what next".** `getProjectNextAction` in `frontend/src/features/guided/model.ts` turns chain state into the next step. A reload or another device shows the same step.
- **The simulation follows the contracts.** `frontend/src/features/beginner/sim/simChain.ts` implements the same rules in the browser. A differential test plays the same actions against it and against the real contracts, and compares the results.
- **A transaction counts only when its event is found.** A receipt can succeed while the call inside a smart-account wrapper fails, so the app looks for the TrustLaunch event with the expected values.
- **The indexer is a convenience.** Balances, rights and deadlines are always read from the contracts.

Folders in `frontend/src`: `app/` (routes and policies), `pages/`, `features/` (one folder per topic), `blockchain/` (chain access and gateways), `components/`, `indexer/`, and `preflight/` (guarded deployment tools).

## Read more

- [Security model](./SECURITY_MODEL.md): who can do what, and what is not protected
- [Known limitations](./KNOWN_LIMITATIONS.md): defects and open items
- [Development](./DEVELOPMENT.md): build, test and release
- [v2 specification](./V2_SPEC.vi.md) (Vietnamese): every rule, with its reason
- [Archive](./ARCHIVE.md): earlier design notes and evidence
