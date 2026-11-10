# Status register

**Last updated:** 2026-11-11. This is the single place for the current label of every open, deferred, accepted or recently closed item. Older dated checkpoints in `docs/` keep their original wording as history. Where they disagree with this page, this page is current.

The short, reader-friendly summary is [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## Phases

| Phase | Current label |
|---|---|
| 1 — Milestone escrow | Done. [Acceptance 2026-09-27](./PHASE1_ACCEPTANCE_2026-09-27.vi.md) |
| 2 — Multi-project registry | Done. [Summary 2026-10-05](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) |
| 3 — Reviewer staking and reviews | Done for the Owner-approved revised scope (Option B, "pass with documented deviation"). The original G1/G7 gates are out of portfolio scope, see below. [Closure](./PHASE3_CLOSURE_2026-11-02.vi.md) |
| 4 — Challenges and reputation | Partial. One live scenario is complete; five are deferred by Owner decision, see below. |
| 5 — Token vesting and limited governance | Sepolia sandbox accepted by the Owner on 2026-11-09 (17 verified transactions + 1 approved skip). [Public evidence](./PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md) |
| 6 — Credentials, advanced UX, research lab | Meaningfully progressed, **not complete**. Two real, verifiable deliverables; the rest is documented and intentionally not claimed as done.<br>**1. CredentialNFT live on Sepolia** (non-transferable ERC-721 / ERC-5192) at [`0xF4AC81A27e1112130D11d332b80D065742deC9a5`](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5), deployed 2026-11-10 ([deploy tx](https://sepolia.etherscan.io/tx/0x297906ba55287eb4256f76b93cd5da36a33859591141679f13a1515bb6f767fa), block 12103401, finalized). First credential minted for project D2 to its creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` ([mint tx](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6), block 12103562, finalized). No admin, no revocation; it proves a completed on-chain lifecycle, not project quality.<br>**2. Hash Commitment Lab** at `/lab` in the Portfolio Public build (no wallet, no transactions, no RPC). It recomputes D2's real projectId and credential tokenId from public inputs and matches both exactly. It is built and tested, and **merged to `main`** (PR #8, merge commit `df53b298`, 2026-11-10). It is **on the public demo** since the 2026-11-11 deploy from `main`.<br>**Educational tools scope: 1 of 6 sub-topics done** (hashing / commitments). Merkle trees, PoW/PoS simulations, signature (EIP-712) tools and EVM transaction tools are documented in the [Roadmap](./ROADMAP.md) but **not built**. ERC-4337 / paymaster gas sponsorship is **out of scope by Owner decision** (decided, not deferred). |

## Out of portfolio scope or deferred

| Item | Label |
|---|---|
| **Phase 3 G1** (RPC / data completeness) and **G7** (release, depends on G1) | Blocked. It needs a third-party-operated independent RPC source or paid infrastructure outside this project's scope, and code changes cannot resolve it. Everything else in G1 passed: fallback 5/5, Fixture B 15/15 finalized, and the indexer joined 28/28 logs. The missing piece is authenticated provenance from an operator independent of Infura for blocks 11910840–11934089. G7's technical checks §8.1–§8.6 passed; only §8.7 waits on G1. Owner decision 2026-11-09: labelled out of portfolio scope. |
| **P4-FULL-LIVE** (5 remaining live scenarios) | Deferred by Owner decision (2026-11-09). These scenarios need live Sepolia signing in scheduled windows. Done: the Objective-timeout scenario reached FINAL PASS (chain read 2026-11-02, see [Phase 4 offline candidate](./PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md)). Not done: Unchallenged (waiting for Finalize), Primary-overturn (activated, no evidence submitted), Primary-uphold, Backup and Fallback-reject. Raw operational records stay outside the repository. For a complete live worked example in this repo, see the [Phase 5 evidence](./PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md) or [Phase 3 D2-L financial acceptance](./PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md). |
| **P4-ADVANCED-RECOVERY** | Stopped at seal 94 (33 finalized transactions). Deferred together with P4-FULL-LIVE. |
| **PROD-REPUTATION-001** | A MetaMask unsafe-site warning was reported for `trustlaunch.pages.dev`. This is about the domain's reputation with wallet security providers. Checked on 2026-11-09: the domain is **not** on MetaMask's public phishing list ([eth-phishing-detect](https://github.com/MetaMask/eth-phishing-detect), 118,447 blocked entries; no match in the blocklist, fuzzy list or allowlist). Any remaining warning depends on third-party heuristics outside project control. The site still does not invite wallet connections. |
| **P5-01 / P509-04** (production token, treasury and governance policy) | Deferred. These are mainnet/production economic and treasury decisions, out of scope for a portfolio sandbox deployment. |
| **Final learning PDF** | Partial and not required (Owner decision 2026-11-09). |

## Accepted residuals

| Item | Label |
|---|---|
| **P509-03** | Accepted LOW residual. Two tabs can both preview a transaction before the first submit. Low impact; not fixed, by design choice. |
| **P5-10B step 13 skip** | Accepted by the Owner. The 20-block (~4 minute) voting window was too short for manual two-wallet signing plus reconciliation. A future governance demo should use 100+ blocks or pre-staged signing. The skip mechanism is commit `387b5ff0`. |
| **M1 deadline spacing** | The UI now blocks milestone deadlines that are too close together (commit `df37edd4`, merged 2026-11-09). The contract-side fix exists on branch `v2/m1-deadline-regression` but is not deployed; deploying it would mean new contracts with new bytecode. Already-deployed escrows keep the limitation. Owner decision: UI guard only, no redeploy. |
| **Reviewer trust model** | By design: the creator picks the reviewer, and reviewers are slashed only for inactivity, never for a wrong decision. |

## Open engineering items (small, not yet done)

| Item | Label |
|---|---|
| **FSA-M03** | Open. The Phase 1–3 transaction gateways do not track replaced transactions (no `onReplaced`); the newer vesting gateway does. Small, well-scoped fix. |
| **ENG-CI-WARNINGS** | Deferred. CI passes but warns that pinned `actions/checkout` and `actions/setup-node` target Node 20. It also shows `punycode` / `url.parse()` deprecation warnings, likely from dependencies. |

## Audit findings closed on 2026-11-09

These come from the [full system audit of 2026-10-06](./FULL_SYSTEM_AUDIT_2026-10-06.vi.md). That audit's overall "BLOCKED" headline is a dated snapshot; a full re-audit has not been run since. Its findings are tracked one by one here.

| Finding | Closed because | Evidence |
|---|---|---|
| FSA-H01 (enrollment before activation) | Fixed in source and deployed in the `phase3-post-high1` redeployment, recorded as "R3 verified". | Commit `a5e7f7c0`; [deployment](../frontend/src/blockchain/phase3Deployment.json); [master context §R3/R4](./TRUSTLAUNCH_MASTER_CONTEXT.vi.md) |
| FSA-H02 (production reviewer page not configured) | Superseded. Portfolio Public v1.0 deliberately ships without wallet routes. The reviewer page is part of the separate Full DApp build. | `frontend/src/app/fullRoutes.tsx:59`; the build check prints "no Full DApp route chunks" |
| FSA-M01 (production build behind local) | Superseded. Production was release v1.0.0 (tag `4f451b64`, published 2026-11-04) and since 2026-11-11 is deployed from `main`; the Portfolio Public build still has no create form. | GitHub release v1.0.0 |
| FSA-M02 (amounts with more than 6 decimals rounded silently) | Fixed. Input is rejected before conversion. | [`tokenAmount.ts:7`](../frontend/src/blockchain/tokenAmount.ts#L7), `tokenAmount.test.ts` |
| FSA-L01 (formatter check failing) | Fixed. `forge fmt --check` passes in CI. | `.github/workflows/ci.yml:96`; CI run 42649686126 |
| FSA-L02 (dialogs without focus containment) | Re-checked: pass. The shared `Modal` keeps Tab/Shift+Tab inside the dialog and makes the background inert for portal dialogs. All 7 dialogs use it. | [`Modal.tsx:37-44`](../frontend/src/components/ui/Modal.tsx#L37); `ReviewCards.test.tsx:53`, `ReviewLifecycle.test.tsx:269` pass |
| FSA-L03 (horizontal overflow on `/explore` at 360/768 px) | Re-checked: pass. Measured in Chromium on both the Portfolio Public and Full DApp builds, light and dark themes, at 360, 768 and 1440 px: page width equals viewport width on `/explore` and `/`. | Manual Playwright measurement, 2026-11-09 |

Naming note: "HIGH-2" in older files can mean FSA-H02 (above) or the separate frontend-review item FR-02/HIGH-2, which was already closed in [PHASE3_FRONTEND_FINAL_REVIEW.vi.md](./PHASE3_FRONTEND_FINAL_REVIEW.vi.md).
